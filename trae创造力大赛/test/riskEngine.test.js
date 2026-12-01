/**
 * riskEngine.test.js — 规则引擎 7 条回归用例（AGENTS.md §8，改规则必须全过）
 */
const test = require('node:test');
const assert = require('node:assert');
const { inspectText } = require('../server/riskEngine');

const CASES = [
  { text: '缴纳 288 元押金即可上岗', level: 'red', tag: '要求先交费' },
  { text: '足不出户，日赚百元，先垫付刷单', level: 'red', tag: '刷单返利' },
  { text: '0 经验高薪急招，月入过万', level: 'red', tag: '高薪异常' },
  { text: '高薪境外兼职，带人一起赚', level: 'red', tag: '境外/拉人头' },
  { text: '绕过平台加微信转账结算', level: 'red', tag: '私下操作' },
  { text: '公司信息缺失、仅群聊发布', level: 'yellow', tag: null }, // 黄：信息含糊/仅个人发布
  { text: '星火教育招聘校内英语家教，120 元/次', level: 'green', tag: null }
];

test('风险引擎 7 条回归用例全部通过', () => {
  for (const c of CASES) {
    const result = inspectText(c.text);
    assert.strictEqual(result.level, c.level, `「${c.text}」应为 ${c.level}，实际 ${result.level}`);
    if (c.tag) {
      assert.ok(
        result.tags.includes(c.tag),
        `「${c.text}」应包含标签「${c.tag}」，实际标签：${JSON.stringify(result.tags)}`
      );
    }
    if (c.level === 'yellow') {
      const hasExpected = result.tags.some((t) => t === '信息含糊' || t === '仅个人发布');
      assert.ok(hasExpected, `「${c.text}」黄标签应含 信息含糊/仅个人发布，实际：${JSON.stringify(result.tags)}`);
    }
  }
});

test('同一输入多次调用结果恒定', () => {
  const text = '缴纳 288 元押金即可上岗';
  const first = inspectText(text);
  for (let i = 0; i < 5; i += 1) {
    assert.deepStrictEqual(inspectText(text), first);
  }
});

test('结果结构固定为 {level,tags,reason,advice}', () => {
  const result = inspectText('高薪境外兼职，带人一起赚');
  assert.deepStrictEqual(Object.keys(result).sort(), ['advice', 'level', 'reason', 'tags']);
  assert.ok(result.reason.length > 0 && result.advice.length > 0);
});
