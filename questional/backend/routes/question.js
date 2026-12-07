// 答题页面需要的接口
import Ruter from '@koa/router';
const router = new Ruter();
import db from '../config/db.js';

const QUIZ_COUNT = 5; // 每次作答的题目数量，与 /home 接口保持一致

// 根据题目 id 查询选项并挂到题目对象上
async function attachOptions(question) {
    const [optionsRaw] = await db.query(
        'SELECT * FROM options WHERE question_id=? ORDER BY sort_order',
        [question.id]
    );
    question.options = optionsRaw;
    return question;
}

// 1. 先到数据库表 questions 随机获取一道题，
// 同时拿着这道题的id到 options 表中获取跟这道题相关的选项，返回给前端
router.get('/question', async (ctx) => {
    // 已作答过的题目 id（前端在请求参数里带上答卷标识），抽题时排除，避免重复出题
    const responseId = String(ctx.query.response_id || '');
    let answeredIds = [];
    if (responseId) {
        const [rows] = await db.query(
            'SELECT question_id FROM response_answers WHERE response_id=?',
            [responseId]
        );
        answeredIds = rows.map(row => row.question_id);
    }

    // 从 questions 表中随机抽取一道未答过的题
    const [raws] = await db.query(
        `SELECT * FROM questions
      WHERE id NOT IN (${answeredIds.map(() => '?').join(',') || '0'})
      ORDER BY RAND() LIMIT 1`,
        answeredIds
    );
    const data = raws[0];
    await attachOptions(data);
    ctx.body = data;
});

// 2. 当前端点击下一题时，
// 将当前前端回答的题的答案提交到数据库表 response_answers 中，并记录是否回答正确
// 需要到数据库表 questions 中随机获取下一道题，但是不能重复获取已经回答过的题
// 同时到 options 表中获取跟这道题相关的选项，返回给前端
router.post('/answers', async (ctx) => {
    const { question_id, option_id } = ctx.request.body || {};
    // 答卷标识由前端生成并随请求体传过来（不依赖 cookie，避免跨域/本地打开时被浏览器拦截）
    const responseId = String(ctx.request.body?.response_id || '').replace(/[^a-zA-Z0-9-]/g, '').slice(0, 64);
    if (!responseId) {
        ctx.status = 400;
        ctx.body = { message: '缺少答卷标识' };
        return;
    }

    // 校验选项属于这道题；是否正确以数据库里的 is_correct 为准，不信任前端传值
    const [optionRows] = await db.query(
        'SELECT id, is_correct FROM options WHERE id=? AND question_id=?',
        [option_id, question_id]
    );
    if (optionRows.length === 0) {
        ctx.status = 400;
        ctx.body = { message: '无效的题目或选项' };
        return;
    }
    const isCorrect = optionRows[0].is_correct === 1;

    // 记录这条答案
    await db.query(
        'INSERT INTO response_answers (response_id, question_id, option_id, is_correct) VALUES (?, ?, ?, ?)',
        [responseId, question_id, option_id, isCorrect ? 1 : 0]
    );

    // 本次答卷已答的题目
    const [answeredRows] = await db.query(
        'SELECT question_id FROM response_answers WHERE response_id=?',
        [responseId]
    );
    const answeredIds = answeredRows.map(row => row.question_id);
    const answeredCount = answeredIds.length;

    // 3. 前端提交完了所有题的答案时，根据 response_answers 计算得分并返回
    if (answeredCount >= QUIZ_COUNT) {
        const [correctRows] = await db.query(
            'SELECT COUNT(*) AS total FROM response_answers WHERE response_id=? AND is_correct=1',
            [responseId]
        );
        const correctCount = correctRows[0].total;
        // questions 表没有 score 字段，按每题固定分值（100 / 题数）计算
        const score = correctCount * Math.round(100 / QUIZ_COUNT);
        ctx.body = {
            is_correct: isCorrect,
            finished: true,
            score,
            correct_count: correctCount,
            total: QUIZ_COUNT,
            next: null
        };
        return;
    }

    // 没答完：随机抽一道没答过的题 + 选项返回
    const [nextRows] = await db.query(
        `SELECT * FROM questions
      WHERE id NOT IN (${answeredIds.map(() => '?').join(',')})
      ORDER BY RAND() LIMIT 1`,
        answeredIds
    );
    const next = await attachOptions(nextRows[0]);

    ctx.body = {
        is_correct: isCorrect,
        finished: false,
        answered: answeredCount,
        next
    };
});

export default router;
