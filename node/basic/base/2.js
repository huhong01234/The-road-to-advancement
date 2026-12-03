//用户输入
const playerAction=process.argv[process.argv.length-1];
//电脑的输入
const arr=['scissors','rock','paper'];
const computerAction=arr[Math.floor(Math.random()*3)]
if(playerAction===computerAction){
    console.log('平局');
}else if(playerAction==='scissors'&&computerAction==='rock'){
    console.log('电脑赢');
}else if(playerAction==='rock'&&computerAction==='paper'){
    console.log('电脑赢');
}else if(playerAction==='paper'&&computerAction==='scissors'){
    console.log('电脑赢');
}else{
    console.log('用户赢');
}