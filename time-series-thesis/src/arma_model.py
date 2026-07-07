# -*- coding: utf-8 -*-
"""
ARMA模型建模与预测模块
实现自回归滑动平均模型的参数估计、诊断检验与预测
适用于平稳时间序列
"""

import numpy as np
import pandas as pd
import matplotlib.pyplot as plt
from statsmodels.tsa.arima.model import ARIMA
from statsmodels.tsa.stattools import arma_order_select_ic
from statsmodels.stats.diagnostic import acorr_ljungbox
from statsmodels.stats.stattools import jarque_bera, durbin_watson
from scipy import stats
import warnings
warnings.filterwarnings('ignore')

# 设置中文字体
plt.rcParams['font.sans-serif'] = ['SimHei', 'Microsoft YaHei', 'Arial Unicode MS']
plt.rcParams['axes.unicode_minus'] = False


class ARMAModel:
    """
    ARMA模型类
    实现ARMA(p,q)模型的建模、估计、诊断与预测
    适用于平稳时间序列
    """
    
    def __init__(self, order=(1, 1)):
        """
        初始化ARMA模型参数
        
        参数:
            order: tuple (p,q)，AR阶数和MA阶数
        """
        self.p = order[0]
        self.q = order[1]
        self.order = order
        self.model = None
        self.fitted_model = None
        self.residuals = None
        self.aic = None
        self.bic = None
        self.hqic = None
        self.loglik = None
        self.params = None
        self.std_errors = None
        self.pvalues = None
        self.forecast_results = None
        self.series = None
    
    def fit(self, series, trend='n'):
        """
        拟合ARMA模型
        
        参数:
            series: 时间序列数据（pandas Series），必须是平稳序列
            trend: 趋势项 ('n'-无常数, 'c'-常数)
            
        返回:
            self: 拟合后的模型对象
        """
        self.series = series.dropna()
        
        # ARMA模型是ARIMA的特例（d=0）
        try:
            self.model = ARIMA(
                self.series,
                order=(self.p, 0, self.q),
                trend=trend
            )
            
            # 拟合模型，使用默认方法
            self.fitted_model = self.model.fit()
            
            # 提取模型结果
            self.residuals = self.fitted_model.resid
            self.aic = self.fitted_model.aic
            self.bic = self.fitted_model.bic
            self.hqic = self.fitted_model.hqic
            self.loglik = self.fitted_model.llf
            self.params = self.fitted_model.params
            self.std_errors = self.fitted_model.bse
            self.pvalues = self.fitted_model.pvalues
            
            return self
            
        except Exception as e:
            print(f"ARMA({self.p},{self.q})模型拟合失败: {str(e)}")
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
            raise ValueError("模型尚未拟合，请先调用fit方法")
        
        # 获取预测结果
        forecast_result = self.fitted_model.get_forecast(steps=steps)
        
        # 提取预测值
        forecast_mean = forecast_result.predicted_mean
        forecast_ci = forecast_result.conf_int(alpha=alpha)
        
        # 创建预测日期索引
        last_date = self.series.index[-1]
        freq = pd.infer_freq(self.series.index)
        
        if freq is None:
            if isinstance(self.series.index, pd.DatetimeIndex):
                if len(self.series) > 1:
                    delta = self.series.index[1] - self.series.index[0]
                    forecast_index = pd.date_range(
                        start=last_date + delta,
                        periods=steps,
                        freq=delta
                    )
                else:
                    forecast_index = pd.RangeIndex(start=len(self.series), stop=len(self.series) + steps)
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
        n = len(residuals)
        
        # 1. Ljung-Box检验（残差白噪声检验）
        lb_test = acorr_ljungbox(residuals, lags=[6, 12, 18, 24], return_df=True)
        
        # 2. Durbin-Watson检验（一阶自相关检验）
        dw_statistic = durbin_watson(residuals)
        
        # 3. Jarque-Bera正态性检验
        try:
            jb_stat, jb_pvalue, skew, kurtosis = jarque_bera(residuals)
            jb_result = {
                'statistic': jb_stat,
                'pvalue': jb_pvalue,
                'skewness': skew,
                'kurtosis': kurtosis
            }
        except:
            jb_result = None
        
        # 4. 残差基本统计量
        residual_stats = {
            'mean': residuals.mean(),
            'std': residuals.std(),
            'min': residuals.min(),
            'max': residuals.max(),
            'skewness': residuals.skew(),
            'kurtosis': residuals.kurtosis()
        }
        
        return {
            'ljung_box': lb_test,
            'durbin_watson': dw_statistic,
            'jarque_bera': jb_result,
            'residual_stats': residual_stats
        }
    
    def calculate_metrics(self, test_series=None):
        """
        计算模型评估指标
        
        参数:
            test_series: 测试数据，若为None则使用训练数据的拟合效果
            
        返回:
            dict: 评估指标
        """
        if test_series is not None:
            # 使用测试数据评估
            predictions = self.fitted_model.predict(
                start=test_series.index[0],
                end=test_series.index[-1]
            )
            actual = test_series
        else:
            # 使用训练数据的拟合值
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
        
        # 计算R²
        ss_res = np.sum(errors ** 2)
        ss_tot = np.sum((actual - actual.mean()) ** 2)
        r_squared = 1 - (ss_res / ss_tot)
        
        return {
            'MSE': mse,
            'RMSE': rmse,
            'MAE': mae,
            'MAPE': mape,
            'R_squared': r_squared
        }
    
    def get_ar_roots(self):
        """
        计算AR特征方程的根
        用于检验平稳性（所有根在单位圆外则平稳）
        
        返回:
            array: AR特征根
        """
        if self.fitted_model is None:
            raise ValueError("模型尚未拟合")
        
        # 提取AR系数
        ar_params = []
        for i in range(1, self.p + 1):
            param_name = f'ar.L{i}'
            if param_name in self.params.index:
                ar_params.append(self.params[param_name])
        
        if len(ar_params) == 0:
            return np.array([])
        
        # 构建特征多项式并求根
        ar_poly = np.concatenate(([1], -np.array(ar_params)))
        roots = np.roots(ar_poly)
        
        return roots
    
    def get_ma_roots(self):
        """
        计算MA特征方程的根
        用于检验可逆性（所有根在单位圆外则可逆）
        
        返回:
            array: MA特征根
        """
        if self.fitted_model is None:
            raise ValueError("模型尚未拟合")
        
        # 提取MA系数
        ma_params = []
        for i in range(1, self.q + 1):
            param_name = f'ma.L{i}'
            if param_name in self.params.index:
                ma_params.append(self.params[param_name])
        
        if len(ma_params) == 0:
            return np.array([])
        
        # 构建特征多项式并求根
        ma_poly = np.concatenate(([1], np.array(ma_params)))
        roots = np.roots(ma_poly)
        
        return roots
    
    def check_stationarity_invertibility(self):
        """
        检验模型的平稳性和可逆性
        
        返回:
            dict: 检验结果
        """
        ar_roots = self.get_ar_roots()
        ma_roots = self.get_ma_roots()
        
        # 检验平稳性（AR根在单位圆外）
        if len(ar_roots) > 0:
            ar_roots_mod = np.abs(ar_roots)
            is_stationary = np.all(ar_roots_mod > 1)
            min_ar_root = np.min(ar_roots_mod)
        else:
            is_stationary = True  # 纯MA模型总是平稳的
            min_ar_root = np.inf
        
        # 检验可逆性（MA根在单位圆外）
        if len(ma_roots) > 0:
            ma_roots_mod = np.abs(ma_roots)
            is_invertible = np.all(ma_roots_mod > 1)
            min_ma_root = np.min(ma_roots_mod)
        else:
            is_invertible = True  # 纯AR模型总是可逆的
            min_ma_root = np.inf
        
        return {
            'is_stationary': is_stationary,
            'is_invertible': is_invertible,
            'ar_roots': ar_roots,
            'ar_roots_modulus': np.abs(ar_roots) if len(ar_roots) > 0 else [],
            'ma_roots': ma_roots,
            'ma_roots_modulus': np.abs(ma_roots) if len(ma_roots) > 0 else [],
            'min_ar_root': min_ar_root,
            'min_ma_root': min_ma_root
        }
    
    def plot_analysis(self, save_path=None):
        """
        绘制ARMA模型分析图
        
        参数:
            save_path: 保存路径
        """
        if self.fitted_model is None:
            raise ValueError("模型尚未拟合")
        
        fig, axes = plt.subplots(2, 2, figsize=(14, 10))
        
        # 1. 原始序列与拟合值
        ax1 = axes[0, 0]
        ax1.plot(self.series.index, self.series.values, 'b-', label='观测值', linewidth=1)
        ax1.plot(self.series.index, self.fitted_model.fittedvalues, 'r--', 
                label='拟合值', linewidth=1, alpha=0.8)
        ax1.set_title('观测值与拟合值对比', fontsize=12)
        ax1.set_xlabel('时间')
        ax1.set_ylabel('数值')
        ax1.legend()
        ax1.grid(True, alpha=0.3)
        
        # 2. 残差时序图
        ax2 = axes[0, 1]
        residuals = self.residuals.dropna()
        ax2.plot(residuals.index, residuals.values, 'g-', linewidth=0.8, alpha=0.7)
        ax2.axhline(y=0, color='r', linestyle='--', alpha=0.5)
        ax2.set_title('残差时序图', fontsize=12)
        ax2.set_xlabel('时间')
        ax2.set_ylabel('残差')
        ax2.grid(True, alpha=0.3)
        
        # 3. 残差直方图
        ax3 = axes[1, 0]
        ax3.hist(residuals.values, bins=20, density=True, alpha=0.7, color='steelblue')
        mu, std = stats.norm.fit(residuals.values)
        xmin, xmax = ax3.get_xlim()
        x = np.linspace(xmin, xmax, 100)
        p = stats.norm.pdf(x, mu, std)
        ax3.plot(x, p, 'r-', linewidth=2, label='正态分布')
        ax3.set_title('残差分布', fontsize=12)
        ax3.set_xlabel('残差')
        ax3.set_ylabel('密度')
        ax3.legend()
        ax3.grid(True, alpha=0.3)
        
        # 4. 残差Q-Q图
        ax4 = axes[1, 1]
        stats.probplot(residuals.values, dist="norm", plot=ax4)
        ax4.set_title('残差Q-Q图', fontsize=12)
        ax4.grid(True, alpha=0.3)
        
        plt.tight_layout()
        
        if save_path:
            plt.savefig(save_path, dpi=300, bbox_inches='tight')
        
        return fig
    
    def summary(self):
        """
        输出模型摘要信息
        
        返回:
            str: 模型摘要
        """
        if self.fitted_model is None:
            return "模型尚未拟合"
        
        return self.fitted_model.summary()


class AutoARMA:
    """
    自动ARMA模型选择类
    基于信息准则自动选择最优ARMA阶数
    """
    
    def __init__(self, max_p=5, max_q=5, criterion='aic'):
        """
        初始化自动选择参数
        
        参数:
            max_p: AR最大阶数
            max_q: MA最大阶数
            criterion: 选择准则 ('aic', 'bic', 'hqic')
        """
        self.max_p = max_p
        self.max_q = max_q
        self.criterion = criterion
        self.best_model = None
        self.best_order = None
        self.results_df = None
    
    def fit(self, series, trend='n'):
        """
        自动搜索最优ARMA模型
        
        参数:
            series: 时间序列数据（必须是平稳序列）
            trend: 趋势项
            
        返回:
            ARMAModel: 最优模型
        """
        results = []
        best_criterion_value = np.inf
        
        # 遍历所有可能的阶数组合
        for p in range(self.max_p + 1):
            for q in range(self.max_q + 1):
                # 跳过(0,0)模型
                if p == 0 and q == 0:
                    continue
                
                try:
                    model = ARMAModel(order=(p, q))
                    fitted = model.fit(series, trend=trend)
                    
                    if fitted is None:
                        continue
                    
                    # 获取信息准则值
                    if self.criterion == 'aic':
                        criterion_value = fitted.aic
                    elif self.criterion == 'bic':
                        criterion_value = fitted.bic
                    elif self.criterion == 'hqic':
                        criterion_value = fitted.hqic
                    else:
                        criterion_value = fitted.aic
                    
                    results.append({
                        'order': (p, q),
                        'aic': fitted.aic,
                        'bic': fitted.bic,
                        'hqic': fitted.hqic,
                        'loglik': fitted.loglik,
                        'criterion_value': criterion_value
                    })
                    
                    # 更新最优模型
                    if criterion_value < best_criterion_value:
                        best_criterion_value = criterion_value
                        self.best_model = fitted
                        self.best_order = (p, q)
                        
                except Exception as e:
                    continue
        
        # 创建结果DataFrame
        self.results_df = pd.DataFrame(results)
        if len(self.results_df) > 0:
            self.results_df = self.results_df.sort_values('criterion_value')
        
        return self.best_model
    
    def get_best_order(self):
        """返回最优阶数"""
        return self.best_order
    
    def get_results_table(self, top_n=10):
        """
        返回模型选择结果表
        
        参数:
            top_n: 返回前n个最优模型
            
        返回:
            DataFrame: 结果表
        """
        if self.results_df is None or len(self.results_df) == 0:
            return None
        
        return self.results_df.head(top_n)[['order', 'aic', 'bic', 'hqic', 'loglik']]


if __name__ == '__main__':
    # 测试代码
    from data_loader import DataLoader
    from exploratory_analysis import ExploratoryAnalysis
    
    print("=" * 60)
    print("ARMA模型模块测试")
    print("=" * 60)
    
    # 加载数据
    loader = DataLoader()
    cpi_df = loader.load_cpi_data()
    
    # CPI数据通常已经是平稳的，先检验
    analyzer = ExploratoryAnalysis(cpi_df, 'cpi')
    stationarity = analyzer.stationarity_tester.comprehensive_test(cpi_df['cpi'], 'CPI')
    print(f"\nCPI序列平稳性检验:")
    print(f"  ADF检验p值: {stationarity['adf_result']['p_value']:.6f}")
    print(f"  KPSS检验p值: {stationarity['kpss_result']['p_value']:.6f}")
    print(f"  综合结论: {stationarity['overall_conclusion']}")
    
    # 自动选择ARMA阶数
    print("\n正在自动选择最优ARMA模型...")
    auto_arma = AutoARMA(max_p=3, max_q=3, criterion='aic')
    best_model = auto_arma.fit(cpi_df['cpi'])
    
    print(f"\n最优模型阶数: ARMA{auto_arma.get_best_order()}")
    print("\n前5个最优模型:")
    print(auto_arma.get_results_table(top_n=5))
    
    # 检验平稳性和可逆性
    print("\n模型性质检验:")
    properties = best_model.check_stationarity_invertibility()
    print(f"  平稳性: {'是' if properties['is_stationary'] else '否'}")
    print(f"  可逆性: {'是' if properties['is_invertible'] else '否'}")
    
    # 残差诊断
    print("\n残差诊断:")
    diagnosis = best_model.diagnose_residuals()
    print(f"  Durbin-Watson统计量: {diagnosis['durbin_watson']:.4f}")
    print(f"  Ljung-Box检验p值: {diagnosis['ljung_box']['lb_pvalue'].values}")
