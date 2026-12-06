// 答题页面需要的接口
import Ruter from '@koa/router';
const router = new Ruter();
import db from '../config/db.js';
// 1. 先到数据库表 questions 随机获取一道题， 
// 同时拿着这道题的id到 options 表中获取跟这道题相关的选项，返回给前端
router.get('/question', async (ctx) => {
    //从question表中找出一条随机数据
    const [raws] = await db.query('SELECT * FROM questions ORDER BY RAND() LIMIT 1');
    // console.log(raws);
    ctx.body = raws[0];
})

 






// 2. 当前端点击下一题时，
// 将当前前端回答的题的答案提交到数据库表 response_answers 中，并记录是否回答正确
// 需要到数据库表 questions 中随机获取下一道题，但是不能重复获取已经回答过的题
// 同时到 options 表中获取跟这道题相关的选项，返回给前端

// 3. 当前端提交完了所有题的答案时，根据 response_answers 表中的数据，计算出用户回答的得分
// 并将得分返回给前端





export default router;


