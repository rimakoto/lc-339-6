import type { ParsedVoiceData } from "@/types";

const CN_NUM_MAP: Record<string, number> = {
  零: 0, 〇: 0, 一: 1, 幺: 1, 二: 2, 两: 2, 俩: 2, 三: 3, 四: 4,
  五: 5, 六: 6, 七: 7, 八: 8, 九: 9, 十: 10, 百: 100, 千: 1000,
  万: 10000, 亿: 100000000,
};

const AMOUNT_UNITS = ["块", "元", "块钱", "元钱", "圆", "RMB", "rmb", "￥", "¥"];
const PAYER_KEYWORDS = ["付了", "付", "花了", "花", "垫付", "垫了", "出了", "出", "付的", "结账", "买单", "埋单"];
const SHARE_KEYWORDS = ["平摊", "分摊", "AA", "aa", "人均", "平分", "对半分", "大家摊"];
const EVERYONE_KEYWORDS = ["所有人", "全部人", "大家", "全体", "每个人", "每人"];
const NOTE_KEYWORDS = ["买的", "的", "吃了", "吃", "用于", "花在", "用在"];
const STOP_CHARS = ["，", "。", "、", "；", "：", "！", "？", ",", ".", ";", ":", "!", "?", " "];
const NUMBER_PATTERN = String.raw`\d+(?:\.\d+)?|[零〇一二两三四五六七八九十百千万亿幺俩]+(?:点[零〇一二三四五六七八九]+)?`;

function cnToNumber(cn: string): number | null {
  if (!cn) return null;
  const normalized = cn.replace("点", ".");

  const directMatch = normalized.match(/^(\d+(?:\.\d+)?)$/);
  if (directMatch) {
    return parseFloat(directMatch[1]);
  }

  if (/^[零〇一二两三四五六七八九十百千万亿幺俩.]+$/.test(normalized)) {
    let result = 0;
    let current = 0;
    let temp = 0;
    let hasUnit = false;

    for (let i = 0; i < normalized.length; i++) {
      const char = normalized[i];

      if (char === ".") {
        const decimalPart = normalized.slice(i + 1);
        let decimal = 0;
        for (let j = 0; j < decimalPart.length; j++) {
          const d = CN_NUM_MAP[decimalPart[j]];
          if (d !== undefined && d < 10) {
            decimal += d * Math.pow(10, -(j + 1));
          }
        }
        return result + temp + current + decimal;
      }

      const val = CN_NUM_MAP[char];
      if (val === undefined) continue;

      if (val >= 10) {
        hasUnit = true;
        if (val === 10 && temp === 0) {
          temp = 1;
        }
        temp = (temp || 1) * val;
        if (val >= 10000) {
          current += temp;
          result += current;
          current = 0;
          temp = 0;
        } else if (val >= 100) {
          current += temp;
          temp = 0;
        }
      } else {
        if (hasUnit) {
          temp = val;
          hasUnit = false;
        } else {
          temp = temp * 10 + val;
        }
      }
    }
    return result + current + temp;
  }

  return null;
}

export function parseVoiceInput(text: string): ParsedVoiceData {
  const result: ParsedVoiceData = {};
  if (!text) return result;

  const cleaned = text.trim();
  const segments = cleaned.split(/[，。；,.;\s]+/).filter(Boolean);

  const currencyAmountRegex = new RegExp(`(${NUMBER_PATTERN})\\s*(?:块钱|元钱|块|元|圆|RMB|rmb|￥|¥)`, "g");
  const currencyMatches = [...cleaned.matchAll(currencyAmountRegex)];
  if (currencyMatches.length > 0) {
    const amountText = currencyMatches[0][1];
    const num = cnToNumber(amountText);
    if (num !== null && num > 0) {
      result.amount = num;
    }
  }

  if (!result.amount) {
    for (const kw of PAYER_KEYWORDS) {
      const amountAfterAction = cleaned.match(
        new RegExp(`${kw}(?:[^，。；,.;!?！？]{0,12}?)(?:花费|金额|一共|总共)?\\s*(${NUMBER_PATTERN})(?!\\s*(?:人|位|个))`)
      );
      if (amountAfterAction) {
        const num = cnToNumber(amountAfterAction[1]);
        if (num !== null && num > 0) {
          result.amount = num;
          break;
        }
      }
    }
  }

  for (const kw of PAYER_KEYWORDS) {
    const idx = cleaned.indexOf(kw);
    if (idx !== -1) {
      const before = cleaned.slice(0, idx).trim();
      const nameMatch = before.match(/([\u4e00-\u9fa5A-Za-z]{1,10})$/);
      if (nameMatch) {
        result.payerName = nameMatch[1];
      }
      break;
    }
  }

  if (!result.payerName) {
    const payerPatterns = [
      /^([\u4e00-\u9fa5A-Za-z]{1,10})(?=付|花|垫|出|结账|买单|埋单)/,
    ];
    for (const pattern of payerPatterns) {
      const m = cleaned.match(pattern);
      if (m) {
        result.payerName = m[1];
        break;
      }
    }
  }

  const countMatch = cleaned.match(/(\d+|[一二两三四五六七八九十俩]+)\s*(?:人|位|个)/);
  if (countMatch) {
    const n = cnToNumber(countMatch[1]);
    if (n !== null && n > 0) {
      result.participantCount = n;
    }
  }

  for (const kw of EVERYONE_KEYWORDS) {
    if (cleaned.includes(kw)) {
      result.shareAll = true;
      break;
    }
  }

  for (const kw of SHARE_KEYWORDS) {
    if (cleaned.includes(kw)) {
      if (!result.shareAll && !result.participantCount) {
        result.shareAll = true;
      }
      break;
    }
  }

  const nameSegments = segments.flatMap((seg) => {
    for (const kw of [...PAYER_KEYWORDS, ...SHARE_KEYWORDS, ...AMOUNT_UNITS, ...NOTE_KEYWORDS]) {
      if (seg.includes(kw)) return [];
    }
    if (/\d/.test(seg)) return [];
    if (seg.length < 2 || seg.length > 4) return [];
    return [seg];
  });
  if (nameSegments.length > 0) {
    result.participantNames = [...new Set(nameSegments)];
  }

  if (!result.note) {
    const amountMatch = currencyMatches[0];
    for (const kw of PAYER_KEYWORDS) {
      const payerIdx = cleaned.indexOf(kw);
      if (payerIdx === -1 || !amountMatch?.index) continue;
      const noteStart = payerIdx + kw.length;
      const noteEnd = amountMatch.index;
      const note = cleaned
        .slice(noteStart, noteEnd)
        .replace(/^(了|的|一共|总共|花费|金额)/, "")
        .trim();
      if (note.length >= 2 && note.length <= 12 && !new RegExp(NUMBER_PATTERN).test(note)) {
        result.note = note;
        break;
      }
    }
  }

  for (const kw of NOTE_KEYWORDS) {
    const idx = cleaned.indexOf(kw);
    if (idx !== -1) {
      const after = cleaned.slice(idx + kw.length).trim();
      if (after) {
        let note = after;
        for (const stop of STOP_CHARS) {
          const stopIdx = note.indexOf(stop);
          if (stopIdx !== -1) {
            note = note.slice(0, stopIdx);
          }
        }
        if (note && note.length <= 10) {
          result.note = note;
          break;
        }
      }
    }
  }

  if (!result.note) {
    const knownNames = new Set<string>();
    if (result.payerName) knownNames.add(result.payerName);
    if (result.participantNames) result.participantNames.forEach((n) => knownNames.add(n));

    for (const seg of segments) {
      if (knownNames.has(seg)) continue;
      if (/\d/.test(seg)) continue;
      let hasAmountUnit = false;
      for (const unit of AMOUNT_UNITS) {
        if (seg.includes(unit)) {
          hasAmountUnit = true;
          break;
        }
      }
      if (hasAmountUnit) continue;
      let hasKeyword = false;
      for (const kw of [...PAYER_KEYWORDS, ...SHARE_KEYWORDS]) {
        if (seg.includes(kw)) {
          hasKeyword = true;
          break;
        }
      }
      if (hasKeyword) continue;
      if (/人|位|个/.test(seg)) continue;
      if (seg.length >= 2 && seg.length <= 10) {
        result.note = seg;
        break;
      }
    }
  }

  return result;
}
