import dotenv from 'dotenv';
import express from 'express';
import cookieParser from 'cookie-parser';
import path from 'path';
import { fileURLToPath } from 'url';
import { nanoid } from 'nanoid';
import fetch from 'node-fetch';

// 使用新的 SQLite 数据库
import {
  createUser,
  getUserByEmail,
  getUserById,
  updateUserPoints,
  updateUserLogin,
  saveUserInput,
  saveAnalysis,
  getAnalysesByUserId,
  getAnalysisById,
  getAllUsers,
  getAllInputs,
  getAllAnalyses,
  getStats,
  logEvent,
  getSystemLogs,
  migrateFromJson,
  nowIso,
  createArticle,
  getArticleBySlug,
  getArticles,
  incrementArticleView,
  searchArticles,
  createCase,
  getCaseById,
  getCases,
  incrementCaseView,
  getDb,
  createShareReward,
  getUserShareRewards,
  getUserProfiles,
  createUserProfile,
  getUserProfileById,
  updateUserProfile,
  deleteUserProfile,
  setDefaultProfile,
  getUserPreferences,
  updateUserPreferences,
} from './database.js';
import { hashPassword, verifyPassword, signToken, requireAuth, getTokenFromReq, verifyToken } from './auth.js';
import { BAZI_SYSTEM_INSTRUCTION, buildUserPrompt } from './prompt.js';
import { handleAnalyzeStream } from './analyzeStream.js';
import { calculateLifeTimeline } from './baziCalculator.js';

dotenv.config();

const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;
const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret-change-me';

const DEFAULT_API_BASE_URL = process.env.API_BASE_URL || 'https://ttkk.inping.com/v1';
const DEFAULT_API_KEY = process.env.API_KEY || 'sk-xl7wmNBKET4xcCdXC47xNlA4I7bPm6NB4SBNQzp8eeJDhLap'; // 免费API密钥
const DEFAULT_MODEL = process.env.DEFAULT_MODEL || 'gemini-3-pro-preview';

// 模型降级列表：当主模型失败时依次尝试
const FALLBACK_MODELS = [
  'gemini-2.5-pro',
];

const FREE_INIT_POINTS = process.env.FREE_INIT_POINTS ? parseInt(process.env.FREE_INIT_POINTS, 10) : 1000;
const COST_PER_ANALYSIS = process.env.COST_PER_ANALYSIS ? parseInt(process.env.COST_PER_ANALYSIS, 10) : 50;

const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '2mb' }));
app.use(cookieParser());

const authCookieOptions = {
  httpOnly: true,
  sameSite: 'lax',
  secure: process.env.NODE_ENV === 'production',
  maxAge: 30 * 24 * 60 * 60 * 1000,
};

const sanitizeEmail = (email) => String(email || '').trim().toLowerCase();

const getAuthedUser = (req) => {
  const token = getTokenFromReq(req);
  if (!token) return null;
  try {
    const decoded = verifyToken(token, JWT_SECRET);
    const user = getUserById(decoded.sub);
    if (!user) return null;
    return { user, decoded };
  } catch {
    return null;
  }
};

app.get('/api/health', (_req, res) => res.json({ ok: true }));

app.post('/api/auth/register', async (req, res) => {
  const email = sanitizeEmail(req.body?.email);
  const password = String(req.body?.password || '');
  if (!email || !password || password.length < 6) return res.status(400).json({ error: 'INVALID_INPUT' });

  // 检查邮箱是否已存在
  const existing = getUserByEmail(email);
  if (existing) return res.status(409).json({ error: 'EMAIL_EXISTS' });

  const passwordHash = await hashPassword(password);
  const user = createUser(nanoid(), email, passwordHash, FREE_INIT_POINTS);

  // 记录日志
  logEvent('info', '用户注册', { email }, user.id, req.ip);

  const token = signToken({ sub: user.id, email: user.email }, JWT_SECRET);
  res.cookie('token', token, authCookieOptions);
  return res.json({ user: { id: user.id, email: user.email, points: user.points } });
});

app.post('/api/auth/login', async (req, res) => {
  const email = sanitizeEmail(req.body?.email);
  const password = String(req.body?.password || '');
  if (!email || !password) return res.status(400).json({ error: 'INVALID_INPUT' });

  const user = getUserByEmail(email);
  if (!user) return res.status(401).json({ error: 'INVALID_CREDENTIALS' });

  const ok = await verifyPassword(password, user.passwordHash);
  if (!ok) return res.status(401).json({ error: 'INVALID_CREDENTIALS' });

  // 更新登录信息
  updateUserLogin(user.id);
  logEvent('info', '用户登录', { email }, user.id, req.ip);

  const token = signToken({ sub: user.id, email: user.email }, JWT_SECRET);
  res.cookie('token', token, authCookieOptions);
  return res.json({ user: { id: user.id, email: user.email, points: user.points } });
});

app.post('/api/auth/logout', (_req, res) => {
  res.clearCookie('token');
  return res.json({ ok: true });
});

app.get('/api/auth/me', (req, res) => {
  const info = getAuthedUser(req);
  if (!info) return res.status(200).json({ user: null });
  return res.json({ user: { id: info.user.id, email: info.user.email, points: info.user.points } });
});

app.get('/api/history', requireAuth(JWT_SECRET), (req, res) => {
  const analyses = getAnalysesByUserId(req.auth.sub, 20, 0);
  const list = analyses.map((a) => ({
    id: a.id,
    createdAt: a.createdAt,
    cost: a.cost,
    summary: a.analysisData?.summary || ''
  }));
  return res.json({ items: list });
});

app.get('/api/history/:id', requireAuth(JWT_SECRET), (req, res) => {
  const analysis = getAnalysisById(req.params.id);
  if (!analysis || analysis.userId !== req.auth.sub) {
    return res.status(404).json({ error: 'NOT_FOUND' });
  }
  return res.json({
    item: {
      id: analysis.id,
      createdAt: analysis.createdAt,
      cost: analysis.cost,
      result: {
        chartData: analysis.chartData,
        analysis: analysis.analysisData,
      }
    }
  });
});

// 新增流式分析端点
app.post('/api/analyze-stream', async (req, res) => {
  const body = req.body || {};
  const useCustomApi = Boolean(body.useCustomApi);

  let authedInfo = null;

  if (!useCustomApi) {
    let info = getAuthedUser(req);

    if (info) {
      authedInfo = info;
      if (info.user.points < COST_PER_ANALYSIS) {
        res.setHeader('Content-Type', 'text/event-stream');
        res.write(`event: error\n`);
        res.write(`data: ${JSON.stringify({ error: 'INSUFFICIENT_POINTS', points: info.user.points })}\n\n`);
        return res.end();
      }
    }
  }

  req.__authedInfo = authedInfo;
  return handleAnalyzeStream(req, res);
});

app.post('/api/analyze', async (req, res) => {
  const body = req.body || {};
  const useCustomApi = Boolean(body.useCustomApi);

  let authedInfo = null;

  let apiBaseUrl = String(body.apiBaseUrl || '').trim().replace(/\/+$/, '');
  let apiKey = String(body.apiKey || '').trim();
  let modelName = String(body.modelName || '').trim();

  const input = {
    name: body.name || '',
    birthPlace: body.birthPlace || '',
    gender: body.gender,
    birthYear: body.birthYear,
    yearPillar: body.yearPillar,
    monthPillar: body.monthPillar,
    dayPillar: body.dayPillar,
    hourPillar: body.hourPillar,
    startAge: body.startAge,
    firstDaYun: body.firstDaYun,
  };

  if (!useCustomApi) {
    let info = getAuthedUser(req);

    // 允许未登录用户免费体验（游客模式）
    if (info) {
      authedInfo = info;
      // 已登录用户检查积分
      if (info.user.points < COST_PER_ANALYSIS) {
        return res.status(402).json({ error: 'INSUFFICIENT_POINTS', points: info.user.points });
      }
    }
    // 未登录用户可以免费体验一次（游客模式，不扣点）

    apiBaseUrl = DEFAULT_API_BASE_URL;
    apiKey = DEFAULT_API_KEY;
    modelName = DEFAULT_MODEL;

    // 检查 API 配置
    if (!DEFAULT_API_KEY || DEFAULT_API_KEY === 'sk-example-key') {
      return res.status(500).json({
        error: 'SERVER_DEFAULT_KEY_NOT_SET',
        message: 'Please configure API key on server or use custom API with your own key'
      });
    }
  } else {
    if (!apiBaseUrl || !apiKey || !modelName) return res.status(400).json({ error: 'MISSING_CUSTOM_API_CONFIG' });
  }

  // 预计算生命周期骨架 (Skeleton)
  let skeletonData = null;
  try {
    skeletonData = calculateLifeTimeline(input);
  } catch (err) {
    console.error('骨架计算失败:', err);
    return res.status(500).json({
      error: 'SKELETON_CALC_FAILED',
      message: '流年骨架计算失败，请检查输入数据'
    });
  }

  const userPrompt = String(body.userPrompt || '').trim() || buildUserPrompt({ ...input, gender: input.gender }, skeletonData);

  // 构建要尝试的模型列表（主模型 + 降级模型）
  const modelsToTry = [modelName];
  // 只有使用默认模型时才启用降级机制
  if (!useCustomApi) {
    modelsToTry.push(...FALLBACK_MODELS);
  }

  // 单次请求函数
  const makeRequest = async (currentModel, currentApiBaseUrl, currentApiKey) => {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 180000); // 180秒超时

    try {
      const response = await fetch(`${currentApiBaseUrl}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${currentApiKey}`,
        },
        signal: controller.signal,
        body: JSON.stringify({
          model: currentModel,
          messages: [
            { role: 'system', content: BAZI_SYSTEM_INSTRUCTION },
            { role: 'user', content: userPrompt },
          ],
          temperature: 0.7,
        }),
      });

      clearTimeout(timeoutId);
      return response;
    } catch (error) {
      clearTimeout(timeoutId);
      if (error.name === 'AbortError') {
        throw new Error('Request timeout');
      }
      throw error;
    }
  };

  // 带重试的单模型请求
  const tryModelWithRetries = async (currentModel) => {
    let retryCount = 0;
    const maxRetries = 1; // 每个模型最多重试1次

    while (retryCount <= maxRetries) {
      try {
        console.log(`尝试模型: ${currentModel} (第${retryCount + 1}次)`);
        const response = await makeRequest(currentModel, apiBaseUrl, apiKey);

        if (response.ok) {
          return { success: true, response, model: currentModel };
        }

        // 检查是否是可重试的错误
        const errText = await response.text();
        console.warn(`模型 ${currentModel} 请求失败:`, response.status, errText.substring(0, 200));

        // 401/403 认证错误不重试
        if (response.status === 401 || response.status === 403) {
          return { success: false, error: 'AUTH_ERROR', status: response.status, errText };
        }

        retryCount++;
        if (retryCount <= maxRetries) {
          await new Promise(resolve => setTimeout(resolve, 2000)); // 等待2秒后重试
        }
      } catch (err) {
        console.warn(`模型 ${currentModel} 请求异常:`, err.message);
        retryCount++;
        if (retryCount <= maxRetries) {
          await new Promise(resolve => setTimeout(resolve, 2000));
        }
      }
    }

    return { success: false, error: 'FAILED_AFTER_RETRIES' };
  };

  // 依次尝试所有模型
  let lastError = null;
  let successResponse = null;
  let usedModel = null;

  for (const currentModel of modelsToTry) {
    const result = await tryModelWithRetries(currentModel);

    if (result.success) {
      successResponse = result.response;
      usedModel = result.model;
      console.log(`✓ 模型 ${currentModel} 请求成功`);
      break;
    }

    lastError = result;
    console.warn(`✗ 模型 ${currentModel} 失败，尝试下一个...`);
  }

  if (!successResponse) {
    console.error('所有模型均失败:', lastError);

    if (lastError?.error === 'AUTH_ERROR') {
      return res.status(500).json({
        error: 'API_AUTH_FAILED',
        message: 'API密钥认证失败，请检查API配置'
      });
    }

    return res.status(502).json({
      error: 'ALL_MODELS_FAILED',
      message: '所有AI模型均无法响应，请稍后重试',
      triedModels: modelsToTry
    });
  }

  const response = successResponse;

  const responseText = await response.text();
  let jsonResult;
  try {
    jsonResult = JSON.parse(responseText);
  } catch (e) {
    console.error('API response parse error. Status:', response.status, 'Content type:', response.headers.get('content-type'));
    console.error('Body preview:', responseText.substring(0, 200));
    return res.status(502).json({ 
      error: 'INVALID_API_RESPONSE', 
      message: 'AI服务返回了非JSON格式数据',
      details: responseText.substring(0, 100)
    });
  }

  let content = jsonResult.choices?.[0]?.message?.content;
  if (!content) return res.status(502).json({ error: 'EMPTY_MODEL_RESPONSE' });

  // 清理可能的 markdown 代码块标记
  content = content.trim();

  // 移除 <think> 思考过程标签（包括多行）
  content = content.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();

  // 移除可能的开场白（如"好的"、"我来分析"等）
  content = content.replace(/^[\s\S]*?(?=\{)/m, '');

  if (content.startsWith('```json')) {
    content = content.slice(7);
  } else if (content.startsWith('```')) {
    content = content.slice(3);
  }
  if (content.endsWith('```')) {
    content = content.slice(0, -3);
  }
  content = content.trim();

  // 尝试提取JSON对象（找到第一个{和最后一个}）
  const jsonStart = content.indexOf('{');
  const jsonEnd = content.lastIndexOf('}');
  if (jsonStart !== -1 && jsonEnd !== -1 && jsonEnd > jsonStart) {
    content = content.slice(jsonStart, jsonEnd + 1);
  }

  let data;
  try {
    data = JSON.parse(content);
  } catch (parseErr) {
    console.error('JSON parse error:', parseErr.message, 'Content:', content.substring(0, 200));
    return res.status(502).json({ error: 'INVALID_JSON_FORMAT', message: '模型返回的数据格式无效' });
  }
  if (!data.chartPoints || !Array.isArray(data.chartPoints)) return res.status(502).json({ error: 'INVALID_MODEL_JSON' });

  const result = {
    chartData: data.chartPoints,
    analysis: {
      bazi: data.bazi || [],
      summary: data.summary || '无摘要',
      summaryScore: data.summaryScore || 5,
      personality: data.personality || '无性格分析',
      personalityScore: data.personalityScore || 5,
      industry: data.industry || '无',
      industryScore: data.industryScore || 5,
      fengShui: data.fengShui || '建议多亲近自然，保持心境平和。',
      fengShuiScore: data.fengShuiScore || 5,
      wealth: data.wealth || '无',
      wealthScore: data.wealthScore || 5,
      marriage: data.marriage || '无',
      marriageScore: data.marriageScore || 5,
      health: data.health || '无',
      healthScore: data.healthScore || 5,
      family: data.family || '无',
      familyScore: data.familyScore || 5,
      crypto: data.crypto || '暂无交易分析',
      cryptoScore: data.cryptoScore || 5,
      cryptoYear: data.cryptoYear || '待定',
      cryptoStyle: data.cryptoStyle || '现货定投',
    },
  };

  let user = null;
  let cost = 0;
  let isGuest = false;

  // 记录用户输入信息
  const inputId = nanoid();
  const startTime = Date.now();

  if (!useCustomApi) {
    const info = authedInfo;

    // 保存用户输入
    saveUserInput({
      id: inputId,
      userId: info ? info.user.id : null,
      name: input.name,
      gender: input.gender,
      birthYear: input.birthYear,
      yearPillar: input.yearPillar,
      monthPillar: input.monthPillar,
      dayPillar: input.dayPillar,
      hourPillar: input.hourPillar,
      startAge: input.startAge,
      firstDaYun: input.firstDaYun,
      modelName: usedModel,
      apiBaseUrl: apiBaseUrl,
      useCustomApi: false,
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
    });

    // 保存分析结果
    const analysisId = nanoid();

    if (info) {
      // 已登录用户：扣除积分并保存到账户
      const newPoints = Math.max(0, info.user.points - COST_PER_ANALYSIS);
      updateUserPoints(info.user.id, newPoints);
      cost = COST_PER_ANALYSIS;

      saveAnalysis({
        id: analysisId,
        userId: info.user.id,
        inputId: inputId,
        cost,
        modelUsed: usedModel,
        chartData: result.chartData,
        analysisData: result.analysis,
        processingTimeMs: Date.now() - startTime,
        status: 'completed',
      });

      logEvent('info', '生成分析', { analysisId, cost, model: usedModel }, info.user.id, req.ip);
      user = { id: info.user.id, email: info.user.email, points: newPoints };
    } else {
      // 游客模式：免费体验，不扣点，标记为游客
      isGuest = true;

      saveAnalysis({
        id: analysisId,
        userId: null,
        inputId: inputId,
        cost: 0,
        modelUsed: usedModel,
        chartData: result.chartData,
        analysisData: result.analysis,
        processingTimeMs: Date.now() - startTime,
        status: 'completed',
      });

      logEvent('info', '游客体验', { analysisId, model: usedModel }, null, req.ip);
    }
  } else {
    // 自定义API模式，记录输入（无用户ID）
    saveUserInput({
      id: inputId,
      userId: null,
      name: input.name,
      gender: input.gender,
      birthYear: input.birthYear,
      yearPillar: input.yearPillar,
      monthPillar: input.monthPillar,
      dayPillar: input.dayPillar,
      hourPillar: input.hourPillar,
      startAge: input.startAge,
      firstDaYun: input.firstDaYun,
      modelName: modelName,
      apiBaseUrl: apiBaseUrl,
      useCustomApi: true,
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
    });
  }

  return res.json({ result, user, cost, isGuest });
});

// ============ Content API ============

// 文章列表
app.get('/api/content/knowledge', (req, res) => {
  const { category, limit = 20, offset = 0 } = req.query;
  const articles = getArticles(category || null, parseInt(limit), parseInt(offset));
  return res.json({ items: articles, total: articles.length });
});

// 文章详情
app.get('/api/content/knowledge/:slug', (req, res) => {
  const article = getArticleBySlug(req.params.slug);
  if (!article) {
    return res.status(404).json({ error: 'ARTICLE_NOT_FOUND' });
  }
  incrementArticleView(req.params.slug);
  return res.json({ article });
});

// 案例列表
app.get('/api/content/cases', (req, res) => {
  const { curveType, limit = 20, offset = 0 } = req.query;
  const cases = getCases(curveType || null, parseInt(limit), parseInt(offset));
  return res.json({ items: cases, total: cases.length });
});

// 案例详情
app.get('/api/content/cases/:id', (req, res) => {
  const caseItem = getCaseById(req.params.id);
  if (!caseItem) {
    return res.status(404).json({ error: 'CASE_NOT_FOUND' });
  }
  incrementCaseView(req.params.id);
  return res.json({ case: caseItem });
});

// 搜索
app.get('/api/content/search', (req, res) => {
  const { q, limit = 10 } = req.query;
  if (!q || q.length < 2) {
    return res.status(400).json({ error: 'QUERY_TOO_SHORT' });
  }

  // 搜索文章
  const searchPattern = `%${q}%`;
  const db = getDb();
  const articleStmt = db.prepare(`
    SELECT id, slug, title, category, summary
    FROM knowledge_articles
    WHERE published = 1 AND (title LIKE ? OR summary LIKE ?)
    LIMIT ?
  `);
  const articles = articleStmt.all(searchPattern, searchPattern, parseInt(limit));

  // 搜索案例
  const caseStmt = db.prepare(`
    SELECT id, title, persona, curve_type
    FROM cases
    WHERE published = 1 AND (title LIKE ? OR narrative LIKE ?)
    LIMIT ?
  `);
  const cases = caseStmt.all(searchPattern, searchPattern, parseInt(limit));

  return res.json({ articles, cases });
});

// ============ Share API ============

// POST /api/share/reward - Record and reward sharing
app.post('/api/share/reward', requireAuth(JWT_SECRET), (req, res) => {
  const { platform, analysisId } = req.body;

  // Validate platform
  if (!['twitter', 'telegram', 'wechat'].includes(platform)) {
    return res.status(400).json({ error: 'INVALID_PLATFORM' });
  }

  // Get current user
  const user = getUserById(req.auth.sub);
  if (!user) {
    return res.status(401).json({ error: 'USER_NOT_FOUND' });
  }

  // Create share reward record (trust-based system - no restrictions)
  const shareId = nanoid();
  const pointsRewarded = 300;

  try {
    createShareReward({
      id: shareId,
      userId: user.id,
      platform: platform,
      analysisId: analysisId || null,
      pointsRewarded: pointsRewarded,
      currentPoints: user.points,
      ipAddress: req.ip,
    });

    // Log the event
    logEvent('info', '分享奖励', {
      platform,
      analysisId,
      pointsRewarded,
      shareId
    }, user.id, req.ip);

    // Get updated user points
    const updatedUser = getUserById(user.id);

    return res.json({
      success: true,
      pointsRewarded: pointsRewarded,
      newPointsBalance: updatedUser.points
    });

  } catch (error) {
    console.error('分享奖励创建失败:', error);
    return res.status(500).json({ error: 'INTERNAL_ERROR' });
  }
});

// GET /api/share/history - Get user's share history
app.get('/api/share/history', requireAuth(JWT_SECRET), (req, res) => {
  const limit = Math.min(parseInt(req.query.limit) || 20, 100);
  const offset = Math.max(parseInt(req.query.offset) || 0, 0);

  try {
    const shareRewards = getUserShareRewards(req.auth.sub, limit, offset);

    return res.json({
      items: shareRewards.map(reward => ({
        id: reward.id,
        platform: reward.platform,
        analysisId: reward.analysisId,
        pointsRewarded: reward.pointsRewarded,
        sharedAt: reward.sharedAt
      }))
    });

  } catch (error) {
    console.error('获取分享历史失败:', error);
    return res.status(500).json({ error: 'INTERNAL_ERROR' });
  }
});

// GET /api/profiles - Get user's profiles (for share tracking)
app.get('/api/profiles', requireAuth(JWT_SECRET), (req, res) => {
  try {
    const profiles = getUserProfiles(req.auth.sub);

    return res.json({
      profiles: profiles.map(profile => ({
        id: profile.id,
        name: profile.name,
        gender: profile.gender,
        birthYear: profile.birthYear,
        isDefault: profile.isDefault,
        createdAt: profile.createdAt
      }))
    });

  } catch (error) {
    console.error('获取用户档案失败:', error);
    return res.status(500).json({ error: 'INTERNAL_ERROR' });
  }
});

// ============ Profile Management API ============

// POST /api/profiles - Create a new profile
app.post('/api/profiles', requireAuth(JWT_SECRET), (req, res) => {
  const { name, gender, birthYear, yearPillar, monthPillar, dayPillar, hourPillar, startAge, firstDaYun, birthPlace } = req.body;

  // Validate required fields
  if (!name || !gender || !birthYear) {
    return res.status(400).json({ error: 'MISSING_REQUIRED_FIELDS', message: 'Name, gender, and birthYear are required' });
  }

  // Validate gender
  if (!['male', 'female'].includes(gender)) {
    return res.status(400).json({ error: 'INVALID_GENDER', message: 'Gender must be male or female' });
  }

  try {
    const profileId = nanoid();
    const profile = createUserProfile({
      id: profileId,
      userId: req.auth.sub,
      name,
      gender,
      birthYear,
      yearPillar,
      monthPillar,
      dayPillar,
      hourPillar,
      startAge,
      firstDaYun,
      birthPlace,
      isDefault: false,
    });

    logEvent('info', '创建档案', { profileId, name }, req.auth.sub, req.ip);

    return res.status(201).json({ profile });

  } catch (error) {
    if (error.message === '用户最多只能创建10个档案') {
      return res.status(409).json({ error: 'PROFILE_LIMIT_EXCEEDED', message: error.message });
    }
    console.error('创建档案失败:', error);
    return res.status(500).json({ error: 'INTERNAL_ERROR', message: 'Failed to create profile' });
  }
});

// GET /api/profiles/:id - Get a specific profile
app.get('/api/profiles/:id', requireAuth(JWT_SECRET), (req, res) => {
  const { id } = req.params;

  try {
    const profile = getUserProfileById(id);

    if (!profile) {
      return res.status(404).json({ error: 'PROFILE_NOT_FOUND', message: 'Profile not found' });
    }

    // Check if profile belongs to the authenticated user
    if (profile.userId !== req.auth.sub) {
      return res.status(403).json({ error: 'ACCESS_DENIED', message: 'You can only access your own profiles' });
    }

    return res.json({ profile });

  } catch (error) {
    console.error('获取档案失败:', error);
    return res.status(500).json({ error: 'INTERNAL_ERROR', message: 'Failed to fetch profile' });
  }
});

// PUT /api/profiles/:id - Update a profile
app.put('/api/profiles/:id', requireAuth(JWT_SECRET), (req, res) => {
  const { id } = req.params;
  const { name, gender, birthYear, yearPillar, monthPillar, dayPillar, hourPillar, startAge, firstDaYun, birthPlace } = req.body;

  try {
    // First check if profile exists and belongs to user
    const existingProfile = getUserProfileById(id);

    if (!existingProfile) {
      return res.status(404).json({ error: 'PROFILE_NOT_FOUND', message: 'Profile not found' });
    }

    if (existingProfile.userId !== req.auth.sub) {
      return res.status(403).json({ error: 'ACCESS_DENIED', message: 'You can only update your own profiles' });
    }

    // Validate gender if provided
    if (gender && !['male', 'female'].includes(gender)) {
      return res.status(400).json({ error: 'INVALID_GENDER', message: 'Gender must be male or female' });
    }

    const updateData = {
      name,
      gender,
      birthYear,
      yearPillar,
      monthPillar,
      dayPillar,
      hourPillar,
      startAge,
      firstDaYun,
      birthPlace,
    };

    // Remove undefined fields
    Object.keys(updateData).forEach(key => updateData[key] === undefined && delete updateData[key]);

    const updatedProfile = updateUserProfile(id, updateData);

    if (!updatedProfile) {
      return res.status(500).json({ error: 'UPDATE_FAILED', message: 'Failed to update profile' });
    }

    logEvent('info', '更新档案', { profileId: id, name }, req.auth.sub, req.ip);

    return res.json({ profile: updatedProfile });

  } catch (error) {
    console.error('更新档案失败:', error);
    return res.status(500).json({ error: 'INTERNAL_ERROR', message: 'Failed to update profile' });
  }
});

// DELETE /api/profiles/:id - Delete a profile
app.delete('/api/profiles/:id', requireAuth(JWT_SECRET), (req, res) => {
  const { id } = req.params;

  try {
    // First check if profile exists and belongs to user
    const existingProfile = getUserProfileById(id);

    if (!existingProfile) {
      return res.status(404).json({ error: 'PROFILE_NOT_FOUND', message: 'Profile not found' });
    }

    if (existingProfile.userId !== req.auth.sub) {
      return res.status(403).json({ error: 'ACCESS_DENIED', message: 'You can only delete your own profiles' });
    }

    const success = deleteUserProfile(id);

    if (!success) {
      return res.status(500).json({ error: 'DELETE_FAILED', message: 'Failed to delete profile' });
    }

    logEvent('info', '删除档案', { profileId: id, name: existingProfile.name }, req.auth.sub, req.ip);

    return res.json({ success: true });

  } catch (error) {
    console.error('删除档案失败:', error);
    return res.status(500).json({ error: 'INTERNAL_ERROR', message: 'Failed to delete profile' });
  }
});

// POST /api/profiles/:id/set-default - Set profile as default
app.post('/api/profiles/:id/set-default', requireAuth(JWT_SECRET), (req, res) => {
  const { id } = req.params;

  try {
    // First check if profile exists and belongs to user
    const existingProfile = getUserProfileById(id);

    if (!existingProfile) {
      return res.status(404).json({ error: 'PROFILE_NOT_FOUND', message: 'Profile not found' });
    }

    if (existingProfile.userId !== req.auth.sub) {
      return res.status(403).json({ error: 'ACCESS_DENIED', message: 'You can only set your own profiles as default' });
    }

    const success = setDefaultProfile(req.auth.sub, id);

    if (!success) {
      return res.status(500).json({ error: 'SET_DEFAULT_FAILED', message: 'Failed to set profile as default' });
    }

    logEvent('info', '设置默认档案', { profileId: id, name: existingProfile.name }, req.auth.sub, req.ip);

    return res.json({ success: true });

  } catch (error) {
    console.error('设置默认档案失败:', error);
    return res.status(500).json({ error: 'INTERNAL_ERROR', message: 'Failed to set default profile' });
  }
});

// GET /api/preferences - Get user preferences
app.get('/api/preferences', requireAuth(JWT_SECRET), (req, res) => {
  try {
    const preferences = getUserPreferences(req.auth.sub);
    return res.json({ preferences: preferences || {} });

  } catch (error) {
    console.error('获取用户偏好失败:', error);
    return res.status(500).json({ error: 'INTERNAL_ERROR', message: 'Failed to fetch preferences' });
  }
});

// PUT /api/preferences - Update user preferences
app.put('/api/preferences', requireAuth(JWT_SECRET), (req, res) => {
  const { theme, notificationsEnabled, defaultProfileId } = req.body;

  try {
    // If defaultProfileId is provided, verify it belongs to the user
    if (defaultProfileId) {
      const profile = getUserProfileById(defaultProfileId);
      if (!profile || profile.userId !== req.auth.sub) {
        return res.status(400).json({ error: 'INVALID_PROFILE', message: 'Default profile must belong to you' });
      }
    }

    const updateData = {
      theme,
      notificationsEnabled,
      defaultProfileId,
    };

    // Remove undefined fields
    Object.keys(updateData).forEach(key => updateData[key] === undefined && delete updateData[key]);

    const updatedPreferences = updateUserPreferences(req.auth.sub, updateData);

    logEvent('info', '更新偏好设置', { theme, notificationsEnabled }, req.auth.sub, req.ip);

    return res.json({ preferences: updatedPreferences || {} });

  } catch (error) {
    console.error('更新用户偏好失败:', error);
    return res.status(500).json({ error: 'INTERNAL_ERROR', message: 'Failed to update preferences' });
  }
});

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const distDir = path.join(__dirname, '..', 'dist');

app.use(express.static(distDir));
app.get('*', (_req, res) => res.sendFile(path.join(distDir, 'index.html')));

app.listen(PORT, () => {
  process.stdout.write(`server listening on ${PORT}\n`);
});
