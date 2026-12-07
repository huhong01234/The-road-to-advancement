// 答题页：获取题目、渲染、提交答案
const QUESTION_COUNT = 5; // 与后端 /home 接口约定的每次作答题数
let currentQuestion = null; // 当前题目数据，供“下一题”按钮提交时使用

// 本次答卷标识：前端自己生成，随请求发给后端（sessionStorage 保存，刷新页面进度不丢）
let quizId = sessionStorage.getItem('quiz_id');
if (!quizId) {
  quizId = Date.now() + '-' + Math.random().toString(36).slice(2, 10);
  sessionStorage.setItem('quiz_id', quizId);
}

// 渲染一道题目（题干 + 选项）
function renderQuestion(data) {
  currentQuestion = data;
  // 将题干展示到页面上 id 为 questionText 的元素中
  document.getElementById('questionText').textContent = data.title;

  // 将选项渲染到 id 为 options 的容器中（数据库字段为 label / content）
  const optionsBox = document.getElementById('options');
  optionsBox.innerHTML = '';
  data.options.forEach(option => {
    const optionElement = document.createElement('label');
    optionElement.className = 'option';

    const badge = document.createElement('span');
    badge.className = 'option__badge';
    badge.textContent = option.label;

    const text = document.createElement('span');
    text.className = 'option__text';
    text.textContent = option.content;

    const radio = document.createElement('span');
    radio.className = 'option__radio';

    const input = document.createElement('input');
    input.type = 'radio';
    input.name = 'question-' + data.id;
    input.value = option.id;
    input.className = 'sr-only';

    optionElement.append(badge, text, radio, input);
    optionsBox.appendChild(optionElement);
  });

  // 新题渲染后重置按钮与提示状态
  document.getElementById('nextBtn').disabled = true;
  document.getElementById('submitError').hidden = true;
}

// 更新进度条（current：当前是第几题）
function renderProgress(current) {
  document.getElementById('progressLabel').textContent = '第 ' + current + ' / ' + QUESTION_COUNT + ' 题';
  const percent = Math.round((current * 100) / QUESTION_COUNT);
  document.getElementById('progressPercent').textContent = percent + '%';
  document.getElementById('progressFill').style.transform = 'scaleX(' + current / QUESTION_COUNT + ')';
  document.getElementById('progressBar').setAttribute('aria-valuenow', current);
}

// 监听 options 中的 radio 选中事件，选中后启用“下一题”按钮
document.getElementById('options').addEventListener('change', () => {
  document.getElementById('nextBtn').disabled = false;
});

// 点击“下一题”：提交当前答案，由后端记录并判断对错，返回下一题或最终得分
const nextBtn = document.getElementById('nextBtn');
nextBtn.addEventListener('click', () => {
  // 1. 获取当前选中的选项（注意这里用外层的 currentQuestion，fetch 回调里的 data 拿不到）
  const selectedOption = document.querySelector('input[name="question-' + currentQuestion.id + '"]:checked');
  if (!selectedOption) {
    alert('请选择一个选项');
    return;
  }

  // 2. 提交答案（是否答对由后端根据 options.is_correct 判断，前端不传）
  nextBtn.disabled = true;
  fetch('http://localhost:3000/answers', {
    method: 'POST',
    credentials: 'include', // 跨端口请求也要携带 cookie，后端靠它关联同一次答卷
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      response_id: quizId,
      question_id: currentQuestion.id,
      option_id: selectedOption.value
    })
  })
    .then(response => response.json())
    .then(result => {
      console.log(result);
      if (result.finished) {
        // 3. 全部答完，清掉答卷标识并跳转到结果页展示得分
        sessionStorage.removeItem('quiz_id');
        window.location.href = '/frontend/result.html?score=' + result.score
          + '&correct=' + result.correct_count + '&total=' + result.total;
        return;
      }
      // 4. 渲染下一题并更新进度
      renderQuestion(result.next);
      renderProgress(result.answered + 1);
    })
    .catch((err) => {
      // 提交失败：保留用户选择，恢复按钮允许重试，并提示
      console.error('提交答案失败:', err);
      nextBtn.disabled = false;
      document.getElementById('submitError').hidden = false;
    });
});

// 页面初次加载：获取一道随机题目（带上答卷标识，后端排除已答过的题）
fetch('http://localhost:3000/question?response_id=' + encodeURIComponent(quizId), { credentials: 'include' })
  .then(response => response.json())
  .then(data => {
    console.log(data);
    renderQuestion(data);
    renderProgress(1);
  });
