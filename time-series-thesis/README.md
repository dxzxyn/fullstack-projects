# 基于时间序列模型的宏观经济与金融数据预测研究

## 项目简介

本项目为时间序列分析课程论文，运用ARIMA模型、ARMA模型和指数平滑方法，对中国GDP、CPI和沪深300指数进行建模与预测研究。

## 项目结构

```
time-series-thesis/
├── src/                    # 源代码目录
│   ├── data_loader.py      # 数据加载模块
│   ├── exploratory_analysis.py  # 探索性分析模块
│   ├── arima_model.py      # ARIMA模型模块
│   ├── arma_model.py       # ARMA模型模块
│   ├── exponential_smoothing.py  # 指数平滑模块
│   └── main.py             # 主程序
├── data/                   # 数据目录
├── output/                 # 输出结果目录
├── figures/                # 图表保存目录
├── paper/                  # 论文目录
│   └── 论文_基于时间序列模型的宏观经济与金融数据预测研究.md
├── requirements.txt        # 依赖包列表
└── README.md              # 项目说明
```

## 数据来源

1. **GDP数据**：国家统计局（https://data.stats.gov.cn）
   - 时间区间：2000年第一季度至2024年第三季度
   - 频率：季度数据
   - 单位：亿元人民币

2. **CPI数据**：国家统计局（https://data.stats.gov.cn）
   - 时间区间：2000年1月至2024年10月
   - 频率：月度数据
   - 单位：百分比（同比）

3. **沪深300指数**：Yahoo Finance（000300.SS）
   - 时间区间：2005年4月至2024年10月
   - 频率：月度数据

## 环境配置

### 安装依赖

```bash
pip install -r requirements.txt
```

### Python版本要求

Python 3.8 或更高版本

## 运行项目

### 运行完整分析

```bash
cd src
python main.py
```

### 运行单个模块测试

```bash
# 测试数据加载模块
python data_loader.py

# 测试探索性分析模块
python exploratory_analysis.py

# 测试ARIMA模型模块
python arima_model.py

# 测试ARMA模型模块
python arma_model.py

# 测试指数平滑模块
python exponential_smoothing.py
```

## 主要功能

### 1. 数据加载与预处理
- 从权威数据源获取宏观经济与金融数据
- 缺失值处理与异常值检测
- 数据标准化与对数变换

### 2. 探索性数据分析
- 描述性统计分析
- 平稳性检验（ADF检验、KPSS检验）
- 自相关分析（ACF、PACF）
- 最优差分阶数确定

### 3. 时间序列建模
- **ARIMA模型**：适用于非平稳序列的建模与预测
- **ARMA模型**：适用于平稳序列的建模与预测
- **指数平滑方法**：简单指数平滑、Holt线性趋势法、Holt-Winters季节性方法

### 4. 模型诊断与评价
- 残差白噪声检验（Ljung-Box检验）
- 正态性检验（Jarque-Bera检验）
- 自相关检验（Durbin-Watson检验）
- 预测精度评价（RMSE、MAE、MAPE、R²）

### 5. 预测与可视化
- 多步预测
- 置信区间估计
- 结果可视化（时序图、ACF/PACF图、预测图等）

## 论文结构

论文包含以下章节：

1. **绪论**：研究背景、意义、内容与方法
2. **理论基础**：时间序列分析的基本理论与方法
3. **数据来源与预处理**：数据来源说明与预处理步骤
4. **实证分析**：GDP、CPI、沪深300指数的建模分析
5. **预测结果与模型评价**：预测结果与模型对比
6. **结论与展望**：研究结论、局限与未来方向

## 核心模型

### ARIMA模型

ARIMA(p,d,q)模型是对原序列进行d阶差分后建立的ARMA(p,q)模型：

$$(1 - \sum_{i=1}^{p} \phi_i B^i)(1 - B)^d y_t = c + (1 + \sum_{j=1}^{q} \theta_j B^j)\varepsilon_t$$

### ARMA模型

ARMA(p,q)模型结合了自回归和滑动平均成分：

$$y_t = c + \sum_{i=1}^{p} \phi_i y_{t-i} + \varepsilon_t + \sum_{j=1}^{q} \theta_j \varepsilon_{t-j}$$

### 指数平滑

Holt-Winters季节性方法包含水平、趋势和季节性三个成分：

$$l_t = \alpha(y_t - s_{t-m}) + (1-\alpha)(l_{t-1} + b_{t-1})$$
$$b_t = \beta(l_t - l_{t-1}) + (1-\beta)b_{t-1}$$
$$s_t = \gamma(y_t - l_t) + (1-\gamma)s_{t-m}$$

## 输出结果

运行主程序后，将在以下目录生成结果：

- `output/`：汇总报告、预测结果表格
- `figures/`：各类分析图表（时序图、ACF/PACF图、预测图等）

## 注意事项

1. 本项目使用的数据均为公开数据，仅供学术研究使用
2. 模型预测结果仅供参考，不构成投资建议
3. 运行程序前请确保已安装所有依赖包

## 作者信息

本论文为时间序列分析课程作业

## 参考文献

详见论文参考文献部分
