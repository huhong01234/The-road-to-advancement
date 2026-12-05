//这是问卷调查首页需要的接口

import Ruter from '@koa/router';
const router = new Ruter();
import db from '../config/db.js';


router.get('/test', async (ctx) => {
    //从question表中找出第一条数据
    const [raws] = await db.query('SELECT * FROM questions LIMIT 1');
    // console.log(raws);
    ctx.body = raws[0];


})

router.get('/home',async (ctx)=>{
    //查询questions表中有多少数据
    const [raws]=await db.query('SELECT COUNT(*) AS total FROM questions');
    console.log(raws);
    ctx.body={
        total:raws[0].total,
        question_list_count:5,
    }
})

export default router;


