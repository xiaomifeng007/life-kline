// 60 JiaZi Table
const TIAN_GAN = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
const DI_ZHI = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];

const JIA_ZI = [];
for (let i = 0; i < 60; i++) {
  JIA_ZI.push(TIAN_GAN[i % 10] + DI_ZHI[i % 12]);
}

/**
 * Generates the 100-year life skeleton based on pre-calculated Bazi pillars
 * This avoids the need for full birth date (month/day/hour) and timezone issues on the server
 * by trusting the client-side calculated pillars and start age.
 * 
 * @param {object} input - The input object containing bazi info
 * @returns {object} Skeleton data with timeline
 */
export const calculateLifeTimeline = (input) => {
  const {
    birthYear,
    gender,
    yearPillar,
    monthPillar,
    dayPillar,
    hourPillar,
    startAge,
    firstDaYun
  } = input;

  const bazi = [yearPillar, monthPillar, dayPillar, hourPillar];
  const startAgeInt = parseInt(startAge, 10);
  const birthYearInt = parseInt(birthYear, 10);

  // 1. Determine Direction of DaYun
  // Yang Stems: 甲, 丙, 戊, 庚, 壬
  const yangStems = ['甲', '丙', '戊', '庚', '壬'];
  const yearStem = yearPillar.charAt(0);
  const isYangYear = yangStems.includes(yearStem);
  
  // Gender: Male=1, Female=0
  // Male: Yang->Forward, Yin->Backward
  // Female: Yang->Backward, Yin->Forward
  const isMale = gender === 'Male';
  let isForward = false;
  if (isMale) {
    isForward = isYangYear;
  } else {
    isForward = !isYangYear; 
  }

  // 2. Generate DaYun Sequence
  let daYunIndex = JIA_ZI.indexOf(firstDaYun);
  if (daYunIndex === -1) {
    console.warn('First DaYun not found in JiaZi:', firstDaYun);
    daYunIndex = 0; 
  }

  const daYunList = [];
  // Generate enough steps for 100+ years (12 steps * 10 years = 120 years)
  for (let i = 0; i < 15; i++) {
    let idx;
    if (isForward) {
      idx = (daYunIndex + i) % 60;
    } else {
      idx = (daYunIndex - i) % 60;
      if (idx < 0) idx += 60;
    }
    daYunList.push(JIA_ZI[idx]);
  }

  // 3. Generate 1-100 Timeline
  const timeline = [];
  
  // Calculate Base Year GanZhi index (Calendar Year)
  // 1984 was 甲子 (Index 0)
  // We align 1984 to 0.
  let baseYearGanZhiIndex = (birthYearInt - 1984) % 60;
  if (baseYearGanZhiIndex < 0) baseYearGanZhiIndex += 60;

  for (let age = 1; age <= 100; age++) {
    const currentYear = birthYearInt + (age - 1);
    
    // Calculate Year GanZhi
    const yearIdx = (baseYearGanZhiIndex + (age - 1)) % 60;
    const ganZhi = JIA_ZI[yearIdx];

    // Determine DaYun
    let daYunStr = "童限";
    if (age >= startAgeInt) {
      // Calculate which step of DaYun
      const daYunStep = Math.floor((age - startAgeInt) / 10);
      if (daYunStep < daYunList.length) {
        daYunStr = daYunList[daYunStep];
      } else {
        daYunStr = "晚运";
      }
    }

    timeline.push({
      age,
      year: currentYear,
      ganZhi,
      daYun: daYunStr
    });
  }

  return {
    bazi,
    startAge: startAgeInt,
    direction: isForward ? '顺行' : '逆行',
    timeline
  };
};
