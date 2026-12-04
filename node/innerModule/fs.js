const http=require('node:http');
const fs=require('node:fs');

const server=http.createServer((req,res)=>{
    // res.end('hello world');
    // fs.readFile('./1.webp',(err,data) => {
    //     res.end(data);
    // })
    // const data =fs.readFileSync('./1.webp');
    // console.log(data);
    if(req.url=='/info'){
        res.writeHead(200,{'Content-Type':'text/plain; charset=utf-8'});
        const data =fs.readFileSync('./info.txt');
        res.end(data);
    }else if(req.url=='/1'){
        const data =fs.readFileSync('./1.webp');
        res.end(data);
    }else{
        res.end("404 not found");

    }

});



// 监听端口 3001
server.listen(3001,()=>{
    console.log('server is running at http://localhost:3001');
});