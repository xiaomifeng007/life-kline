import React, { useState, useRef } from 'react';
import { Share2, Download, Twitter, Send, Copy, Check, QrCode, X, Image } from 'lucide-react';
import html2canvas from 'html2canvas';
import { QRCodeSVG } from 'qrcode.react';

interface SharePanelProps {
  userName?: string;
  resultRef: React.RefObject<HTMLDivElement>;
  shareUrl?: string;
}

const SharePanel: React.FC<SharePanelProps> = ({ userName, resultRef, shareUrl }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [showQR, setShowQR] = useState(false);
  const [exporting, setExporting] = useState(false);

  const currentUrl = shareUrl || window.location.href;
  const shareText = userName
    ? `查看${userName}的人生K线命理报告 - 洞悉命运起伏，预见人生轨迹`
    : '人生K线 - 结合八字命理与金融可视化，洞悉命运起伏';

  // 导出为图片
  const handleExportImage = async () => {
    if (!resultRef.current) return;
    setExporting(true);

    try {
      const canvas = await html2canvas(resultRef.current, {
        scale: 2,
        useCORS: true,
        backgroundColor: '#ffffff',
        logging: false,
      });

      const link = document.createElement('a');
      link.download = `${userName || 'LifeKLine'}_Report_${Date.now()}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
    } catch (error) {
      console.error('Export failed:', error);
      alert('导出图片失败，请尝试使用截图功能');
    } finally {
      setExporting(false);
    }
  };

  // 分享到 Twitter
  const handleShareTwitter = () => {
    const url = `https://twitter.com/intent/tweet?text=${encodeURIComponent(shareText)}&url=${encodeURIComponent(currentUrl)}&via=laoshiline`;
    window.open(url, '_blank', 'width=550,height=420');
  };

  // 分享到 Telegram
  const handleShareTelegram = () => {
    const url = `https://t.me/share/url?url=${encodeURIComponent(currentUrl)}&text=${encodeURIComponent(shareText)}`;
    window.open(url, '_blank', 'width=550,height=420');
  };

  // 复制链接
  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(currentUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (error) {
      // Fallback for older browsers
      const textarea = document.createElement('textarea');
      textarea.value = currentUrl;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  // 显示微信二维码
  const handleShowQR = () => {
    setShowQR(true);
    setIsOpen(false);
  };

  return (
    <>
      {/* Share Button */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-indigo-600 to-purple-600 text-white rounded-lg hover:from-indigo-700 hover:to-purple-700 transition-all font-medium text-sm shadow-sm"
      >
        <Share2 className="w-4 h-4" />
        分享
      </button>

      {/* Share Panel Dropdown */}
      {isOpen && (
        <div className="absolute right-0 top-full mt-2 bg-white rounded-xl shadow-2xl border border-gray-200 py-3 min-w-[240px] z-50 animate-fade-in">
          <div className="px-4 pb-2 mb-2 border-b border-gray-100">
            <p className="text-sm font-bold text-gray-800">分享此报告</p>
            <p className="text-xs text-gray-500">让更多人了解人生K线</p>
          </div>

          {/* 导出图片 */}
          <button
            onClick={handleExportImage}
            disabled={exporting}
            className="w-full px-4 py-2.5 text-left text-sm text-gray-700 hover:bg-gray-50 flex items-center gap-3 transition-colors disabled:opacity-50"
          >
            {exporting ? (
              <div className="w-5 h-5 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin" />
            ) : (
              <Image className="w-5 h-5 text-green-600" />
            )}
            <span>{exporting ? '正在生成...' : '保存为图片'}</span>
          </button>

          {/* 分享到 Twitter */}
          <button
            onClick={handleShareTwitter}
            className="w-full px-4 py-2.5 text-left text-sm text-gray-700 hover:bg-gray-50 flex items-center gap-3 transition-colors"
          >
            <Twitter className="w-5 h-5 text-sky-500" />
            <span>分享到 Twitter</span>
          </button>

          {/* 分享到 Telegram */}
          <button
            onClick={handleShareTelegram}
            className="w-full px-4 py-2.5 text-left text-sm text-gray-700 hover:bg-gray-50 flex items-center gap-3 transition-colors"
          >
            <Send className="w-5 h-5 text-blue-500" />
            <span>分享到 Telegram</span>
          </button>

          {/* 微信二维码 */}
          <button
            onClick={handleShowQR}
            className="w-full px-4 py-2.5 text-left text-sm text-gray-700 hover:bg-gray-50 flex items-center gap-3 transition-colors"
          >
            <QrCode className="w-5 h-5 text-green-500" />
            <span>微信扫码分享</span>
          </button>

          <div className="my-2 border-t border-gray-100" />

          {/* 复制链接 */}
          <button
            onClick={handleCopyLink}
            className="w-full px-4 py-2.5 text-left text-sm text-gray-700 hover:bg-gray-50 flex items-center gap-3 transition-colors"
          >
            {copied ? (
              <Check className="w-5 h-5 text-green-600" />
            ) : (
              <Copy className="w-5 h-5 text-gray-500" />
            )}
            <span>{copied ? '已复制!' : '复制链接'}</span>
          </button>
        </div>
      )}

      {/* QR Code Modal */}
      {showQR && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-2xl p-6 mx-4 max-w-sm w-full animate-fade-in">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-bold text-gray-800">微信扫码分享</h3>
              <button
                onClick={() => setShowQR(false)}
                className="text-gray-400 hover:text-gray-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex justify-center p-6 bg-gray-50 rounded-xl">
              <QRCodeSVG
                value={currentUrl}
                size={180}
                level="M"
                includeMargin
                bgColor="#ffffff"
                fgColor="#000000"
              />
            </div>

            <p className="text-center text-sm text-gray-500 mt-4">
              使用微信扫描二维码分享给好友
            </p>
          </div>
        </div>
      )}

      {/* Click outside to close */}
      {isOpen && (
        <div
          className="fixed inset-0 z-40"
          onClick={() => setIsOpen(false)}
        />
      )}
    </>
  );
};

export default SharePanel;
