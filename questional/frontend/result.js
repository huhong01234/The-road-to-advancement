// 结果页：从 URL 参数读取得分并展示
const params = new URLSearchParams(window.location.search);
const score = Number(params.get('score')) || 0;
const correct = Number(params.get('correct')) || 0;
const total = Number(params.get('total')) || 5;

document.getElementById('screen-result').hidden = false;
document.getElementById('resultScore').textContent = score;
document.getElementById('resultCorrect').textContent = '你答对了 ' + correct + ' / ' + total + ' 题';
document.getElementById('resultAccuracy').textContent = '正确率 ' + Math.round((correct * 100) / total) + '%';

// 圆环进度（pathLength=100，dashoffset 越小得分环占比越大）
document.getElementById('ringValue').style.strokeDashoffset = 100 - score;

// 根据得分给出反馈文案
const feedback = document.getElementById('resultFeedback');
if (score >= 80) {
  feedback.textContent = '太棒了，你是个生活小达人！';
} else if (score >= 60) {
  feedback.textContent = '不错不错，生活常识掌握得挺好，再接再厉！';
} else {
  feedback.textContent = '多留意身边的生活小常识，下次一定更好！';
}

// 再测一次：回到答题页重新开始
document.getElementById('retestBtn').addEventListener('click', () => {
  window.location.href = '/frontend/question.html';
});

// 返回首页
document.getElementById('homeBtn').addEventListener('click', () => {
  window.location.href = '/frontend/index.html';
});
