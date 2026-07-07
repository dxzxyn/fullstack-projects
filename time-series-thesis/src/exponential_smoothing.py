# -*- coding: utf-8 -*-
"""
指数平滑预测模型模块
实现简单指数平滑、Holt线性趋势法和Holt-Winters季节性方法
"""

import numpy as np
import pandas as pd
import matplotlib.pyplot as plt
from scipy.optimize import minimize
from scipy import stats
import warnings
warnings.filterwarnings('ignore')

# 设置中文字体
plt.rcParams['font.sans-serif'] = ['SimHei', 'Microsoft YaHei', 'Arial Unicode MS']
plt.rcParams['axes.unicode_minus'] = False


class SimpleExponentialSmoothing:
    """
    简单指数平滑模型（SES）
    适用于无趋势、无季节性的平稳序列
    """
    
    def __init__(self, alpha=None):
        """
        初始化简单指数平滑模型
        
        参数:
            alpha: 平滑系数 (0 < alpha < 1)，若为None则自动优化
        """
        self.alpha = alpha
        self.level = None
        self.fitted_values = None
        self.residuals = None
        self.sse = None
        self.forecast_values = None
        self.series = None
    
    def fit(self, series):
        """
        拟合简单指数平滑模型
        
        参数:
            series: 时间序列数据
            
        返回:
            self: 拟合后的模型对象
        """
        self.series = series.dropna().values
        n = len(self.series)
        
        # 如果没有指定alpha，则通过最小化SSE来优化
        if self.alpha is None:
            self.alpha = self._optimize_alpha()
        
        # 计算平滑值
        self.level = np.zeros(n)
        self.level[0] = self.series[0]  # 初始值
        
        for t in range(1, n):
            self.level[t] = self.alpha * self.series[t] + (1 - self.alpha) * self.level[t-1]
        
        # 计算拟合值（一步预测）
        self.fitted_values = np.zeros(n)
        self.fitted_values[0] = self.series[0]
        for t in range(1, n):
            self.fitted_values[t] = self.level[t-1]
        
        # 计算残差
        self.residuals = self.series - self.fitted_values
        self.sse = np.sum(self.residuals[1:] ** 2)  # 从第二个观测开始
        
        return self
    
    def _optimize_alpha(self):
        """
        通过最小化SSE来优化alpha
        
        返回:
            float: 最优alpha值
        """
        def objective(alpha):
            if alpha <= 0 or alpha >= 1:
                return np.inf
            
            n = len(self.series)
            level = np.zeros(n)
            level[0] = self.series[0]
            
            for t in range(1, n):
                level[t] = alpha * self.series[t] + (1 - alpha) * level[t-1]
            
            # 计算拟合值和SSE
            fitted = np.zeros(n)
            fitted[0] = self.series[0]
            for t in range(1, n):
                fitted[t] = level[t-1]
            
            residuals = self.series - fitted
            sse = np.sum(residuals[1:] ** 2)
            
            return sse
        
        # 使用黄金分割法寻找最优alpha
        result = minimize(objective, x0=0.3, bounds=[(0.01, 0.99)], method='L-BFGS-B')
        return result.x[0]
    
    def forecast(self, steps=12):
        """
        进行多步预测
        
        参数:
            steps: 预测步数
            
        返回:
            array: 预测值
        """
        if self.level is None:
            raise ValueError("模型尚未拟合")
        
        # 简单指数平滑的所有未来预测值都等于最后一个平滑水平
        self.forecast_values = np.full(steps, self.level[-1])
        
        return self.forecast_values
    
    def calculate_metrics(self):
        """
        计算模型评估指标
        
        返回:
            dict: 评估指标
        """
        if self.residuals is None:
            raise ValueError("模型尚未拟合")
        
        # 从第二个观测开始计算（第一个没有预测值）
        residuals = self.residuals[1:]
        actual = self.series[1:]
        fitted = self.fitted_values[1:]
        
        mse = np.mean(residuals ** 2)
        rmse = np.sqrt(mse)
        mae = np.mean(np.abs(residuals))
        mape = np.mean(np.abs(residuals / actual)) * 100
        
        # R²
        ss_res = np.sum(residuals ** 2)
        ss_tot = np.sum((actual - np.mean(actual)) ** 2)
        r_squared = 1 - (ss_res / ss_tot)
        
        return {
            'alpha': self.alpha,
            'MSE': mse,
            'RMSE': rmse,
            'MAE': mae,
            'MAPE': mape,
            'R_squared': r_squared,
            'SSE': self.sse
        }


class HoltLinearTrend:
    """
    Holt线性趋势法（双参数指数平滑）
    适用于有线性趋势但无季节性的序列
    """
    
    def __init__(self, alpha=None, beta=None, damped=False, phi=None):
        """
        初始化Holt线性趋势模型
        
        参数:
            alpha: 水平平滑系数
            beta: 趋势平滑系数
            damped: 是否使用阻尼趋势
            phi: 阻尼系数 (0 < phi < 1)
        """
        self.alpha = alpha
        self.beta = beta
        self.damped = damped
        self.phi = phi if phi is not None else 0.98
        self.level = None
        self.trend = None
        self.fitted_values = None
        self.residuals = None
        self.sse = None
        self.series = None
    
    def fit(self, series):
        """
        拟合Holt线性趋势模型
        
        参数:
            series: 时间序列数据
            
        返回:
            self: 拟合后的模型对象
        """
        self.series = series.dropna().values
        n = len(self.series)
        
        # 优化参数
        if self.alpha is None or self.beta is None:
            self.alpha, self.beta = self._optimize_params()
        
        # 初始化
        self.level = np.zeros(n)
        self.trend = np.zeros(n)
        
        # 初始值设定
        self.level[0] = self.series[0]
        if n > 1:
            self.trend[0] = self.series[1] - self.series[0]
        else:
            self.trend[0] = 0
        
        # 递推计算
        for t in range(1, n):
            self.level[t] = self.alpha * self.series[t] + (1 - self.alpha) * (self.level[t-1] + self.trend[t-1])
            self.trend[t] = self.beta * (self.level[t] - self.level[t-1]) + (1 - self.beta) * self.trend[t-1]
        
        # 计算拟合值
        self.fitted_values = np.zeros(n)
        self.fitted_values[0] = self.series[0]
        for t in range(1, n):
            if self.damped:
                self.fitted_values[t] = self.level[t-1] + self.phi * self.trend[t-1]
            else:
                self.fitted_values[t] = self.level[t-1] + self.trend[t-1]
        
        # 残差
        self.residuals = self.series - self.fitted_values
        self.sse = np.sum(self.residuals[1:] ** 2)
        
        return self
    
    def _optimize_params(self):
        """
        优化alpha和beta参数
        
        返回:
            tuple: (最优alpha, 最优beta)
        """
        def objective(params):
            alpha, beta = params
            if alpha <= 0 or alpha >= 1 or beta <= 0 or beta >= 1:
                return np.inf
            
            n = len(self.series)
            level = np.zeros(n)
            trend = np.zeros(n)
            
            level[0] = self.series[0]
            trend[0] = self.series[1] - self.series[0] if n > 1 else 0
            
            for t in range(1, n):
                level[t] = alpha * self.series[t] + (1 - alpha) * (level[t-1] + trend[t-1])
                trend[t] = beta * (level[t] - level[t-1]) + (1 - beta) * trend[t-1]
            
            # 计算拟合值和SSE
            fitted = np.zeros(n)
            fitted[0] = self.series[0]
            for t in range(1, n):
                if self.damped:
                    fitted[t] = level[t-1] + self.phi * trend[t-1]
                else:
                    fitted[t] = level[t-1] + trend[t-1]
            
            residuals = self.series - fitted
            sse = np.sum(residuals[1:] ** 2)
            
            return sse
        
        result = minimize(objective, x0=[0.3, 0.1], bounds=[(0.01, 0.99), (0.01, 0.99)], method='L-BFGS-B')
        return result.x[0], result.x[1]
    
    def forecast(self, steps=12):
        """
        进行多步预测
        
        参数:
            steps: 预测步数
            
        返回:
            array: 预测值
        """
        if self.level is None:
            raise ValueError("模型尚未拟合")
        
        forecast_values = np.zeros(steps)
        last_level = self.level[-1]
        last_trend = self.trend[-1]
        
        for h in range(1, steps + 1):
            if self.damped:
                # 阻尼趋势
                damped_trend = last_trend * (self.phi ** h)
                forecast_values[h-1] = last_level + h * damped_trend
            else:
                forecast_values[h-1] = last_level + h * last_trend
        
        return forecast_values
    
    def calculate_metrics(self):
        """
        计算模型评估指标
        
        返回:
            dict: 评估指标
        """
        if self.residuals is None:
            raise ValueError("模型尚未拟合")
        
        residuals = self.residuals[1:]
        actual = self.series[1:]
        
        mse = np.mean(residuals ** 2)
        rmse = np.sqrt(mse)
        mae = np.mean(np.abs(residuals))
        mape = np.mean(np.abs(residuals / actual)) * 100
        
        ss_res = np.sum(residuals ** 2)
        ss_tot = np.sum((actual - np.mean(actual)) ** 2)
        r_squared = 1 - (ss_res / ss_tot)
        
        return {
            'alpha': self.alpha,
            'beta': self.beta,
            'damped': self.damped,
            'phi': self.phi if self.damped else None,
            'MSE': mse,
            'RMSE': rmse,
            'MAE': mae,
            'MAPE': mape,
            'R_squared': r_squared,
            'SSE': self.sse
        }


class HoltWinters:
    """
    Holt-Winters季节性指数平滑模型
    适用于有趋势且有季节性的序列
    """
    
    def __init__(self, seasonal_periods, alpha=None, beta=None, gamma=None, 
                 seasonal_type='multiplicative'):
        """
        初始化Holt-Winters模型
        
        参数:
            seasonal_periods: 季节性周期长度
            alpha: 水平平滑系数
            beta: 趋势平滑系数
            gamma: 季节性平滑系数
            seasonal_type: 季节性类型 ('additive'-加法, 'multiplicative'-乘法)
        """
        self.seasonal_periods = seasonal_periods
        self.alpha = alpha
        self.beta = beta
        self.gamma = gamma
        self.seasonal_type = seasonal_type
        self.level = None
        self.trend = None
        self.seasonal = None
        self.fitted_values = None
        self.residuals = None
        self.sse = None
        self.series = None
    
    def fit(self, series):
        """
        拟合Holt-Winters模型
        
        参数:
            series: 时间序列数据
            
        返回:
            self: 拟合后的模型对象
        """
        self.series = series.dropna().values
        n = len(self.series)
        m = self.seasonal_periods
        
        if n < 2 * m:
            raise ValueError(f"数据长度至少需要{2*m}个观测值")
        
        # 优化参数
        if self.alpha is None or self.beta is None or self.gamma is None:
            self.alpha, self.beta, self.gamma = self._optimize_params()
        
        # 初始化季节性成分
        self.seasonal = np.zeros(n)
        
        # 使用移动平均法估计初始季节性成分
        if self.seasonal_type == 'additive':
            # 加法季节性
            seasonal_avg = np.zeros(m)
            for i in range(m):
                seasonal_avg[i] = np.mean([self.series[i + j * m] for j in range(n // m) if i + j * m < n])
            overall_avg = np.mean(self.series[:m * (n // m)])
            initial_seasonal = seasonal_avg - overall_avg
        else:
            # 乘法季节性
            seasonal_avg = np.zeros(m)
            for i in range(m):
                seasonal_avg[i] = np.mean([self.series[i + j * m] for j in range(n // m) if i + j * m < n])
            overall_avg = np.mean(self.series[:m * (n // m)])
            initial_seasonal = seasonal_avg / overall_avg
        
        # 设置初始季节性值
        for i in range(m):
            self.seasonal[i] = initial_seasonal[i]
        
        # 初始化水平和趋势
        self.level = np.zeros(n)
        self.trend = np.zeros(n)
        
        if self.seasonal_type == 'additive':
            self.level[0] = self.series[0] - self.seasonal[0]
        else:
            self.level[0] = self.series[0] / self.seasonal[0]
        
        self.trend[0] = np.mean([self.series[m:2*m].mean() - self.series[:m].mean()]) / m
        
        # 递推计算
        for t in range(1, n):
            # 计算季节性索引
            seasonal_idx = t % m
            
            if self.seasonal_type == 'additive':
                # 加法模型
                self.level[t] = self.alpha * (self.series[t] - self.seasonal[t - m]) + \
                               (1 - self.alpha) * (self.level[t-1] + self.trend[t-1])
                self.trend[t] = self.beta * (self.level[t] - self.level[t-1]) + \
                               (1 - self.beta) * self.trend[t-1]
                self.seasonal[t] = self.gamma * (self.series[t] - self.level[t]) + \
                                  (1 - self.gamma) * self.seasonal[t - m]
            else:
                # 乘法模型
                self.level[t] = self.alpha * (self.series[t] / self.seasonal[t - m]) + \
                               (1 - self.alpha) * (self.level[t-1] + self.trend[t-1])
                self.trend[t] = self.beta * (self.level[t] - self.level[t-1]) + \
                               (1 - self.beta) * self.trend[t-1]
                self.seasonal[t] = self.gamma * (self.series[t] / self.level[t]) + \
                                  (1 - self.gamma) * self.seasonal[t - m]
        
        # 计算拟合值
        self.fitted_values = np.zeros(n)
        for t in range(n):
            seasonal_idx = t % m
            if self.seasonal_type == 'additive':
                self.fitted_values[t] = self.level[t] + self.seasonal[t]
            else:
                self.fitted_values[t] = self.level[t] * self.seasonal[t]
        
        # 残差
        self.residuals = self.series - self.fitted_values
        self.sse = np.sum(self.residuals ** 2)
        
        return self
    
    def _optimize_params(self):
        """
        优化alpha、beta和gamma参数
        
        返回:
            tuple: (最优alpha, 最优beta, 最优gamma)
        """
        def objective(params):
            alpha, beta, gamma = params
            if alpha <= 0 or alpha >= 1 or beta <= 0 or beta >= 1 or gamma <= 0 or gamma >= 1:
                return np.inf
            
            try:
                # 临时创建模型进行拟合
                temp_model = HoltWinters(
                    seasonal_periods=self.seasonal_periods,
                    alpha=alpha,
                    beta=beta,
                    gamma=gamma,
                    seasonal_type=self.seasonal_type
                )
                temp_model.series = self.series
                
                n = len(self.series)
                m = self.seasonal_periods
                
                # 简化的拟合过程（仅计算SSE）
                seasonal = np.zeros(n)
                
                if self.seasonal_type == 'additive':
                    seasonal_avg = np.zeros(m)
                    for i in range(m):
                        seasonal_avg[i] = np.mean([self.series[i + j * m] for j in range(n // m) if i + j * m < n])
                    overall_avg = np.mean(self.series[:m * (n // m)])
                    initial_seasonal = seasonal_avg - overall_avg
                else:
                    seasonal_avg = np.zeros(m)
                    for i in range(m):
                        seasonal_avg[i] = np.mean([self.series[i + j * m] for j in range(n // m) if i + j * m < n])
                    overall_avg = np.mean(self.series[:m * (n // m)])
                    initial_seasonal = seasonal_avg / overall_avg
                
                for i in range(m):
                    seasonal[i] = initial_seasonal[i]
                
                level = np.zeros(n)
                trend = np.zeros(n)
                
                if self.seasonal_type == 'additive':
                    level[0] = self.series[0] - seasonal[0]
                else:
                    level[0] = self.series[0] / seasonal[0]
                
                trend[0] = np.mean([self.series[m:2*m].mean() - self.series[:m].mean()]) / m
                
                for t in range(1, n):
                    seasonal_idx = t % m
                    
                    if self.seasonal_type == 'additive':
                        level[t] = alpha * (self.series[t] - seasonal[t - m]) + \
                                  (1 - alpha) * (level[t-1] + trend[t-1])
                        trend[t] = beta * (level[t] - level[t-1]) + \
                                  (1 - beta) * trend[t-1]
                        seasonal[t] = gamma * (self.series[t] - level[t]) + \
                                     (1 - gamma) * seasonal[t - m]
                    else:
                        level[t] = alpha * (self.series[t] / seasonal[t - m]) + \
                                  (1 - alpha) * (level[t-1] + trend[t-1])
                        trend[t] = beta * (level[t] - level[t-1]) + \
                                  (1 - beta) * trend[t-1]
                        seasonal[t] = gamma * (self.series[t] / level[t]) + \
                                     (1 - gamma) * seasonal[t - m]
                
                # 计算拟合值和SSE
                fitted = np.zeros(n)
                for t in range(n):
                    if self.seasonal_type == 'additive':
                        fitted[t] = level[t] + seasonal[t]
                    else:
                        fitted[t] = level[t] * seasonal[t]
                
                residuals = self.series - fitted
                sse = np.sum(residuals ** 2)
                
                return sse
            except:
                return np.inf
        
        result = minimize(
            objective, 
            x0=[0.3, 0.1, 0.1], 
            bounds=[(0.01, 0.99), (0.01, 0.99), (0.01, 0.99)], 
            method='L-BFGS-B'
        )
        return result.x[0], result.x[1], result.x[2]
    
    def forecast(self, steps=12):
        """
        进行多步预测
        
        参数:
            steps: 预测步数
            
        返回:
            array: 预测值
        """
        if self.level is None:
            raise ValueError("模型尚未拟合")
        
        forecast_values = np.zeros(steps)
        m = self.seasonal_periods
        last_level = self.level[-1]
        last_trend = self.trend[-1]
        
        for h in range(1, steps + 1):
            seasonal_idx = (len(self.level) + h - 1) % m
            
            if self.seasonal_type == 'additive':
                forecast_values[h-1] = last_level + h * last_trend + self.seasonal[-m + seasonal_idx]
            else:
                forecast_values[h-1] = (last_level + h * last_trend) * self.seasonal[-m + seasonal_idx]
        
        return forecast_values
    
    def calculate_metrics(self):
        """
        计算模型评估指标
        
        返回:
            dict: 评估指标
        """
        if self.residuals is None:
            raise ValueError("模型尚未拟合")
        
        residuals = self.residuals
        actual = self.series
        
        mse = np.mean(residuals ** 2)
        rmse = np.sqrt(mse)
        mae = np.mean(np.abs(residuals))
        mape = np.mean(np.abs(residuals / actual)) * 100
        
        ss_res = np.sum(residuals ** 2)
        ss_tot = np.sum((actual - np.mean(actual)) ** 2)
        r_squared = 1 - (ss_res / ss_tot)
        
        return {
            'alpha': self.alpha,
            'beta': self.beta,
            'gamma': self.gamma,
            'seasonal_periods': self.seasonal_periods,
            'seasonal_type': self.seasonal_type,
            'MSE': mse,
            'RMSE': rmse,
            'MAE': mae,
            'MAPE': mape,
            'R_squared': r_squared,
            'SSE': self.sse
        }


class ExponentialSmoothingSelector:
    """
    指数平滑模型选择器
    根据数据特征自动选择最合适的指数平滑模型
    """
    
    def __init__(self, seasonal_period=None):
        """
        初始化选择器
        
        参数:
            seasonal_period: 季节性周期，若为None则假设无季节性
        """
        self.seasonal_period = seasonal_period
        self.best_model = None
        self.best_model_name = None
        self.all_results = {}
    
    def fit(self, series):
        """
        拟合并选择最优模型
        
        参数:
            series: 时间序列数据
            
        返回:
            object: 最优模型对象
        """
        results = {}
        
        # 1. 简单指数平滑
        try:
            ses = SimpleExponentialSmoothing()
            ses.fit(series)
            ses_metrics = ses.calculate_metrics()
            results['SES'] = {'model': ses, 'metrics': ses_metrics, 'aic': ses_metrics['SSE']}
        except Exception as e:
            print(f"SES拟合失败: {e}")
        
        # 2. Holt线性趋势
        try:
            holt = HoltLinearTrend()
            holt.fit(series)
            holt_metrics = holt.calculate_metrics()
            results['Holt'] = {'model': holt, 'metrics': holt_metrics, 'aic': holt_metrics['SSE']}
        except Exception as e:
            print(f"Holt拟合失败: {e}")
        
        # 3. Holt阻尼趋势
        try:
            holt_damped = HoltLinearTrend(damped=True)
            holt_damped.fit(series)
            holt_damped_metrics = holt_damped.calculate_metrics()
            results['Holt_Damped'] = {'model': holt_damped, 'metrics': holt_damped_metrics, 
                                      'aic': holt_damped_metrics['SSE']}
        except Exception as e:
            print(f"Holt_Damped拟合失败: {e}")
        
        # 4. Holt-Winters（如果有季节性）
        if self.seasonal_period is not None and len(series) >= 2 * self.seasonal_period:
            try:
                hw_add = HoltWinters(seasonal_periods=self.seasonal_period, seasonal_type='additive')
                hw_add.fit(series)
                hw_add_metrics = hw_add.calculate_metrics()
                results['HW_Additive'] = {'model': hw_add, 'metrics': hw_add_metrics, 
                                          'aic': hw_add_metrics['SSE']}
            except Exception as e:
                print(f"HW_Additive拟合失败: {e}")
            
            try:
                hw_mul = HoltWinters(seasonal_periods=self.seasonal_period, seasonal_type='multiplicative')
                hw_mul.fit(series)
                hw_mul_metrics = hw_mul.calculate_metrics()
                results['HW_Multiplicative'] = {'model': hw_mul, 'metrics': hw_mul_metrics, 
                                                'aic': hw_mul_metrics['SSE']}
            except Exception as e:
                print(f"HW_Multiplicative拟合失败: {e}")
        
        self.all_results = results
        
        # 选择最优模型（基于RMSE）
        best_rmse = np.inf
        for name, result in results.items():
            if result['metrics']['RMSE'] < best_rmse:
                best_rmse = result['metrics']['RMSE']
                self.best_model = result['model']
                self.best_model_name = name
        
        return self.best_model
    
    def get_comparison_table(self):
        """
        获取模型对比表
        
        返回:
            DataFrame: 对比结果
        """
        comparison = []
        for name, result in self.all_results.items():
            metrics = result['metrics']
            comparison.append({
                'Model': name,
                'RMSE': metrics['RMSE'],
                'MAE': metrics['MAE'],
                'MAPE': metrics['MAPE'],
                'R_squared': metrics['R_squared']
            })
        
        return pd.DataFrame(comparison)


if __name__ == '__main__':
    # 测试代码
    from data_loader import DataLoader
    
    print("=" * 60)
    print("指数平滑模型模块测试")
    print("=" * 60)
    
    # 加载数据
    loader = DataLoader()
    gdp_df = loader.load_gdp_data()
    
    # 自动选择最优模型
    print("\n自动选择最优指数平滑模型...")
    selector = ExponentialSmoothingSelector(seasonal_period=4)  # GDP数据是季度数据
    best_model = selector.fit(gdp_df['gdp'])
    
    print(f"\n最优模型: {selector.best_model_name}")
    print("\n模型对比:")
    print(selector.get_comparison_table())
    
    # 预测
    forecast = best_model.forecast(steps=4)
    print(f"\n未来4期预测值: {forecast}")
