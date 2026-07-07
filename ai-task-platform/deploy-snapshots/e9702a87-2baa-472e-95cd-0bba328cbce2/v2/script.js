// 我要创建一个电商网站 - 交互脚本
console.log('页面加载完成:', '我要创建一个电商网站');

document.addEventListener('DOMContentLoaded', function() {
  // 为所有按钮添加点击效果
  var buttons = document.querySelectorAll('.btn');
  buttons.forEach(function(btn) {
    btn.addEventListener('click', function(e) {
      var cardTitle = e.target.closest('.card').querySelector('h3').textContent;
      alert('你点击了: ' + cardTitle);
      console.log('用户点击:', cardTitle);
    });
  });

  // 简单的动画效果
  var cards = document.querySelectorAll('.card');
  cards.forEach(function(card, index) {
    card.style.opacity = '0';
    card.style.transform = 'translateY(20px)';
    setTimeout(function() {
      card.style.transition = 'opacity 0.5s, transform 0.5s';
      card.style.opacity = '1';
      card.style.transform = 'translateY(0)';
    }, index * 100);
  });
});
