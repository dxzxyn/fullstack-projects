import React from 'react'
import { BrowserRouter, Routes, Route, Link } from 'react-router-dom'
import './App.css'

// 页面组件
function Home() {
  return (
    <div className="home">
      <h1>欢迎来到 我要创建一个电商网站 - 自动生成的代码</h1>
      <p>项目初始化成功！</p>
    </div>
  )
}

function About() {
  return (
    <div className="about">
      <h1>关于我们</h1>
      <p>这是 我要创建一个电商网站 - 自动生成的代码 的介绍页面</p>
    </div>
  )
}

function App() {
  return (
    <BrowserRouter>
      <div className="app">
        <nav className="navbar">
          <Link to="/" className="nav-link">首页</Link>
          <Link to="/about" className="nav-link">关于</Link>
        </nav>
        
        <main className="main-content">
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/about" element={<About />} />
          </Routes>
        </main>
      </div>
    </BrowserRouter>
  )
}

export default App