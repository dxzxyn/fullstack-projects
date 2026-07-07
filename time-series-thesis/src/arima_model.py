# -*- coding: utf-8 -*-
"""
ARIMA模型建模与预测模块
实现自回归积分滑动平均模型的参数估计、诊断检验与预测
"""

import numpy as np
import pandas as pd
import matplotlib.pyplot as plt
from statsmodels.tsa.arima.model import ARIMA
from statsmodels.stats.diagnostic import acorr_ljungbox
from statsmodels.stats.stattools import jarque_bera
from statsmodels.graphics.tsaplots import plot_acf, plot_pacf
from scipy import stats
import warnings
warnings.filterwarnings('ignore')

# 设置中文字体
plt.rcParams['font.sans-serif'] = ['SimHei', 'Microsoft YaHei', 'Arial Unicode MS']
plt.rcParams['axes.unicode_minus'] = False


class ARIMAModel:
    """
    ARIMA模型类
    实现ARIMA(p,d,q)模型的建模、估计、诊断与预测
    """
    
    def __init__(self, order=(1, 1, 1)):
        """
        初始化ARIMA模型参数
        
        参数:
            order: tuple (p,d,q)，ARIMA参数
        """
        self.order = order
        self.model = None
        self.fitted_model = None
        self.residuals = None
        self.aic = None
        self.bic = None
        self.hqic = None
        self.loglik = None
        self.params = None
        self.forecast_results = None
    
    def fit(self, series):
        """
        拟合ARIMA模型
        
        参数:
            series: 时间序列数据（pandas Series）
            
        返回:
            self: 拟合后的模型对象
        """
        self.series = series.dropna()
        
        try:
            # 创建ARIMA模型，让statsmodels自动处理趋势项
            self.model = ARIMA(self.series, order=self.order)
            
            # 拟合模型
            self.fitted_model = self.model.fit()
            
            # 提取模型结果
            self.residuals = self.fitted_model.resid
            self.aic = self.fitted_model.aic
            self.bic = self.fitted_model.bic
            self.hqic = self.fitted_model.hqic
            self.loglik = self.fitted_model.llf
            self.params = self.fitted_model.params
            
            return self
            
        except Exception as e:
            print(f"ARIMA{self.order}模型拟合失败: {str(e)}")
            return None
    
    def forecast(self, steps=12, alpha=0.05):
        """
        进行多步预测
        
        参数:
            steps: 预测步数
            alpha: 置信水平
            
        返回:
            dict: 预测结果
        """
        if self.fitted_model is None:
            raise ValueError("模型尚未拟合")
        
        # 获取预测结果
        forecast_result = self.fitted_model.get_forecast(steps=steps)
        
        # 提取预测值
        forecast_mean = forecast_result.predicted_mean
        forecast_ci = forecast_result.conf_int(alpha=alpha)
        
        # 创建预测日期索引
        last_date = self.series.index[-1]
        freq = pd.infer_freq(self.series.index)
        
        if freq is None:
            if isinstance(self.series.index, pd.DatetimeIndex) and len(self.series) > 1:
                delta = self.series.index[1] - self.series.index[0]
                forecast_index = pd.date_range(
                    start=last_date + delta,
                    periods=steps,
                    freq=delta
                )
            else:
                forecast_index = pd.RangeIndex(start=len(self.series), stop=len(self.series) + steps)
        else:
            forecast_index = pd.date_range(start=last_date, periods=steps + 1, freq=freq)[1:]
        
        # 设置索引
        forecast_mean.index = forecast_index
        forecast_ci.index = forecast_index
        
        self.forecast_results = {
            'forecast': forecast_mean,
            'lower_ci': forecast_ci.iloc[:, 0],
            'upper_ci': forecast_ci.iloc[:, 1],
            'steps': steps,
            'alpha': alpha
        }
        
        return self.forecast_results
    
    def diagnose_residuals(self):
        """
        残差诊断检验
        
        返回:
            dict: 诊断检验结果
        """
        if self.residuals is None:
            raise ValueError("模型尚未拟合")
        
        residuals = self.residuals.dropna()
        
        # Ljung-Box检验
        lb_test = acorr_ljungbox(residuals, lags=[6, 12, 18, 24], return_df=True)
        
        # 残差统计量
        residual_stats = {
            'mean': residuals.mean(),
            'std': residuals.std(),
            'skewness': residuals.skew(),
            'kurtosis': residuals.kurtosis()
        }
        
        return {
            'ljung_box': lb_test,
            'residual_stats': residual_stats
        }
    
    def calculate_metrics(self):
        """
        计算模型评估指标
        
        返回:
            dict: 评估指标
        """
        if self.residuals is None:
            raise ValueError("模型尚未拟合")
        
        predictions = self.fitted_model.fittedvalues
        actual = self.series
        
        # 对齐数据
        common_index = predictions.index.intersection(actual.index)
        predictions = predictions.loc[common_index]
        actual = actual.loc[common_index]
        
        # 计算误差
        errors = actual - predictions
        mse = np.mean(errors ** 2)
        rmse = np.sqrt(mse)
        mae = np.mean(np.abs(errors))
        mape = np.mean(np.abs(errors / actual)) * 100
        
        # R²
        ss_res = np.sum(errors ** 2)
        ss_tot = np.sum((actual - actual.mean()) ** 2)
        r_squared = 1 - (ss_res / ss_tot) if ss_tot != 0 else 0
        
        return {
            'MSE': mse,
            'RMSE': rmse,
            'MAE': mae,
            'MAPE': mape,
            'R_squared': r_squared
        }
    
    def plot_forecast(self, save_path=None, figsize=(14, 7)):
        """
        绘制预测结果图
        """
        if self.forecast_results is None:
            raise ValueError("请先调用forecast方法")
        
        fig, ax = plt.subplots(figsize=figsize)
        
        # 绘制历史数据
        ax.plot(self.series.index, self.series.values, 'b-', label='历史数据', linewidth=1.5)
        
        # 绘制拟合值
        fitted_values = self.fitted_model.fittedvalues
        ax.plot(fitted_values.index, fitted_values.values, 'g--', 
                label='拟合值', linewidth=1, alpha=0.7)
        
        # 绘制预测值
        forecast = self.forecast_results['forecast']
        lower_ci = self.forecast_results['lower_ci']
        upper_ci = self.forecast_results['upper_ci']
        
        ax.plot(forecast.index, forecast.values, 'r-', label='预测值', linewidth=2)
        ax.fill_between(forecast.index, lower_ci.values, upper_ci.values,
                        color='red', alpha=0.2, label='95%置信区间')
        
        ax.set_title(f'ARIMA{self.order} 模型预测结果', fontsize=14)
        ax.set_xlabel('时间')
        ax.set_ylabel('数值')
        ax.legend()
        ax.grid(True, alpha=0.3)
        
        plt.tight_layout()
        
        if save_path:
            plt.savefig(save_path, dpi=300, bbox_inches='tight')
        
        return fig
    
    def summary(self):
        """输出模型摘要"""
        if self.fitted_model is None:
            return "模型尚未拟合"
        return self.fitted_model.summary()


class AutoARIMA:
    """
    自动ARIMA模型选择类
    """
    
    def __init__(self, max_p=3, max_d=2, max_q=3, criterion='aic'):
        self.max_p = max_p
        self.max_d = max_d
        self.max_q = max_q
        self.criterion = criterion
        self.best_model = None
        self.best_order = None
        self.results_df = None
    
    def fit(self, series):
        """
        自动搜索最优ARIMA模型
        """
        results = []
        best_criterion_value = np.inf
        
        for d in range(self.max_d + 1):
            for p in range(self.max_p + 1):
                for q in range(self.max_q + 1):
                    if p == 0 and q == 0:
                        continue
                    
                    try:
                        model = ARIMAModel(order=(p, d, q))
                        fitted = model.fit(series)
                        
                        if fitted is None:
                            continue
                        
                        # 获取信息准则值
                        if self.criterion == 'aic':
                            criterion_value = fitted.aic
                        elif self.criterion == 'bic':
                            criterion_value = fitted.bic
                        else:
                            criterion_value = fitted.aic
                        
                        results.append({
                            'order': (p, d, q),
                            'aic': fitted.aic,
                            'bic': fitted.bic,
                            'loglik': fitted.loglik,
                            'criterion_value': criterion_value
                        })
                        
                        # 更新最优模型
                        if criterion_value < best_criterion_value:
                            best_criterion_value = criterion_value
                            self.best_model = fitted
                            self.best_order = (p, d, q)
                            
                    except Exception as e:
                        continue
        
        # 创建结果DataFrame
        if len(results) > 0:
            self.results_df = pd.DataFrame(results)
            self.results_df = self.results_df.sort_values('criterion_value')
        
        return self.best_model
    
    def get_best_order(self):
        return self.best_order
    
    def get_results_table(self, top_n=10):
        if self.results_df is None or len(self.results_df) == 0:
            return pd.DataFrame()
        return self.results_df.head(top_n)[['order', 'aic', 'bic', 'loglik']]


if __name__ == '__main__':
    from data_loader import DataLoader
    
    print("=" * 60)
    print("ARIMA模型模块测试")
    print("=" * 60)
    
    loader = DataLoader()
    gdp_df = loader.load_gdp_data()
    
    # 自动选择ARIMA阶数
    print("\n正在自动选择最优ARIMA模型...")
    auto_arima = AutoARIMA(max_p=2, max_d=1, max_q=2, criterion='aic')
    best_model = auto_arima.fit(gdp_df['gdp'])
    
    if best_model is not None:
        print(f"\n最优模型阶数: ARIMA{auto_arima.get_best_order()}")
        print("\n模型选择表（前5个）:")
        print(auto_arima.get_results_table(top_n=5).to_string(index=False))
        
        # 预测
        forecast_results = best_model.forecast(steps=4)
        print(f"\n未来4期预测:")
        print(forecast_results['forecast'])
    else:
        print("模型拟合失败")
