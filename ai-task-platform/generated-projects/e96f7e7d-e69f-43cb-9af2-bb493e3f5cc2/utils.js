// 我要创建一个电商网站
// 自动生成的工具函数

function formatDate(date) {
  return date.toISOString().split("T")[0];
}

function debounce(fn, delay) {
  var timeoutId;
  
  return function() {
    var args = arguments;
    clearTimeout(timeoutId);
    timeoutId = setTimeout(function() {
      fn.apply(null, args);
    }, delay);
  };
}

function generateId() {
  return Math.random().toString(36).substring(2) + Date.now().toString(36);
}

// 测试
console.log("=== 开始工具函数测试 ===");
console.log("格式化日期:", formatDate(new Date("2024-01-15")));
console.log("生成ID:", generateId());

var count = 0;
var debouncedFn = debounce(function() {
  count++;
  console.log("防抖函数执行，计数:", count);
}, 100);

debouncedFn();
debouncedFn();
debouncedFn();
setTimeout(function() {
  console.log("最终计数:", count);
}, 200);