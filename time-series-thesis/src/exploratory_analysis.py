# -*- coding: utf-8 -*-
"""
探索性数据分析与平稳性检验模块
包含：描述性统计、平稳性检验（ADF、KPSS）、自相关分析
"""

import numpy as np
import pandas as pd
import matplotlib.pyplot as plt
from scipy import stats
from statsmodels.tsa.stattools import adfuller, kpss, acf, pacf
from statsmodels.stats.diagnostic import acorr_ljungbox
import warnings
warnings.filterwarnings('ignore')

# 设置中文字体
plt.rcParams['font.sans-serif'] = ['SimHei', 'Microsoft YaHei', 'Arial Unicode MS']
plt.rcParams['axes.unicode_minus'] = False


class StationarityTest:
    """
    时间序列平稳性检验类
    实现ADF检验和KPSS检验
    """
    
    def __init__(self, significance_level=0.05):
        """
        初始化检验参数
        
        参数:
            significance_level: 显著性水平，默认为0.05
        """
        self.significance_level = significance_level
    
    def adf_test(self, series, regression='ct'):
        """
        增广迪基-富勒检验（Augmented Dickey-Fuller Test）
        
        原假设H0: 序列存在单位根（非平稳）
        备择假设H1: 序列不存在单位根（平稳）
        
        参数:
            series: 时间序列数据
            regression: 检验形式 ('c'-常数, 'ct'-常数+趋势, 'ctt'-常数+趋势+趋势平方, 'n'-无常数无趋势)
            
        返回:
            dict: 检验结果
        """
        result = adfuller(series.dropna(), regression=regression, autolag='AIC')
        
        test_statistic = result[0]
        p_value = result[1]
        critical_values = result[4]
        
        # 判断结论
        if p_value < self.significance_level:
            conclusion = "拒绝原假设，序列平稳"
            is_stationary = True
        else:
            conclusion = "无法拒绝原假设，序列非平稳"
            is_stationary = False
        
        return {
            'test_name': 'ADF检验',
            'test_statistic': test_statistic,
            'p_value': p_value,
            'critical_values': critical_values,
            'significance_level': self.significance_level,
            'is_stationary': is_stationary,
            'conclusion': conclusion,
            'regression': regression
        }
    
    def kpss_test(self, series, regression='ct'):
        """
        KPSS检验（Kwiatkowski-Phillips-Schmidt-Shin Test）
        
        原假设H0: 序列平稳
        备择假设H1: 序列非平稳（存在单位根）
        
        参数:
            series: 时间序列数据
            regression: 检验形式 ('c'-水平平稳, 'ct'-趋势平稳)
            
        返回:
            dict: 检验结果
        """
        result = kpss(series.dropna(), regression=regression, nlags='auto')
        
        test_statistic = result[0]
        p_value = result[1]
        critical_values = result[3]
        
        # 判断结论（注意KPSS检验的原假设与ADF相反）
        if p_value < self.significance_level:
            conclusion = "拒绝原假设，序列非平稳"
            is_stationary = False
        else:
            conclusion = "无法拒绝原假设，序列平稳"
            is_stationary = True
        
        return {
            'test_name': 'KPSS检验',
            'test_statistic': test_statistic,
            'p_value': p_value,
            'critical_values': critical_values,
            'significance_level': self.significance_level,
            'is_stationary': is_stationary,
            'conclusion': conclusion,
            'regression': regression
        }
    
    def comprehensive_test(self, series, name="序列"):
        """
        综合平稳性检验（同时进行ADF和KPSS检验）
        
        参数:
            series: 时间序列数据
            name: 序列名称
            
        返回:
            dict: 综合检验结果
        """
        adf_result = self.adf_test(series)
        kpss_result = self.kpss_test(series)
        
        # 综合判断
        if adf_result['is_stationary'] and kpss_result['is_stationary']:
            overall_conclusion = "序列平稳"
        elif not adf_result['is_stationary'] and not kpss_result['is_stationary']:
            overall_conclusion = "序列非平稳，需要差分处理"
        else:
            overall_conclusion = "检验结果不一致，建议进一步分析"
        
        return {
            'series_name': name,
            'adf_result': adf_result,
            'kpss_result': kpss_result,
            'overall_conclusion': overall_conclusion
        }


class AutocorrelationAnalysis:
    """
    自相关分析类
    实现自相关函数（ACF）和偏自相关函数（PACF）分析
    """
    
    def __init__(self, max_lags=40):
        """
        初始化参数
        
        参数:
            max_lags: 最大滞后阶数
        """
        self.max_lags = max_lags
    
    def calculate_acf(self, series, nlags=None):
        """
        计算自相关函数（ACF）
        
        参数:
            series: 时间序列
            nlags: 滞后阶数，默认为初始化时的max_lags
            
        返回:
            tuple: (acf_values, confidence_interval)
        """
        if nlags is None:
            nlags = min(self.max_lags, len(series) // 2 - 1)
        
        series_clean = series.dropna()
        acf_values = acf(series_clean, nlags=nlags, fft=True)
        
        # 计算置信区间（近似95%置信区间）
        n = len(series_clean)
        confidence_interval = 1.96 / np.sqrt(n)
        
        return acf_values, confidence_interval
    
    def calculate_pacf(self, series, nlags=None):
        """
        计算偏自相关函数（PACF）
        
        参数:
            series: 时间序列
            nlags: 滞后阶数
            
        返回:
            tuple: (pacf_values, confidence_interval)
        """
        if nlags is None:
            nlags = min(self.max_lags, len(series) // 2 - 1)
        
        series_clean = series.dropna()
        pacf_values = pacf(series_clean, nlags=nlags, method='ols')
        
        # 计算置信区间
        n = len(series_clean)
        confidence_interval = 1.96 / np.sqrt(n)
        
        return pacf_values, confidence_interval
    
    def ljung_box_test(self, series, lags=None):
        """
        Ljung-Box白噪声检验
        
        原假设H0: 序列是白噪声（无自相关）
        备择假设H1: 序列不是白噪声（存在自相关）
        
        参数:
            series: 时间序列
            lags: 滞后阶数列表
            
        返回:
            DataFrame: 检验结果
        """
        if lags is None:
            lags = [6, 12, 18, 24]
        
        series_clean = series.dropna()
        result = acorr_ljungbox(series_clean, lags=lags, return_df=True)
        
        return result


class ExploratoryAnalysis:
    """
    探索性数据分析类
    整合描述性统计、平稳性检验和自相关分析
    """
    
    def __init__(self, df, target_col):
        """
        初始化分析对象
        
        参数:
            df: DataFrame，包含时间序列数据
            target_col: 目标变量列名
        """
        self.df = df.copy()
        self.target_col = target_col
        self.series = df[target_col].dropna()
        self.stationarity_tester = StationarityTest()
        self.acf_analyzer = AutocorrelationAnalysis()
    
    def descriptive_statistics(self):
        """
        计算描述性统计量
        
        返回:
            dict: 描述性统计结果
        """
        stats_dict = {
            '样本量': len(self.series),
            '均值': self.series.mean(),
            '标准差': self.series.std(),
            '最小值': self.series.min(),
            '25%分位数': self.series.quantile(0.25),
            '中位数': self.series.median(),
            '75%分位数': self.series.quantile(0.75),
            '最大值': self.series.max(),
            '偏度': self.series.skew(),
            '峰度': self.series.kurtosis(),
            '变异系数': self.series.std() / self.series.mean() if self.series.mean() != 0 else np.nan
        }
        
        return stats_dict
    
    def difference_series(self, order=1, seasonal_period=None):
        """
        对序列进行差分处理
        
        参数:
            order: 差分阶数
            seasonal_period: 季节性周期，若为None则进行普通差分
            
        返回:
            Series: 差分后的序列
        """
        series = self.series.copy()
        
        # 季节性差分
        if seasonal_period is not None:
            series = series.diff(seasonal_period)
            series = series.dropna()
        
        # 普通差分
        for _ in range(order):
            series = series.diff()
            series = series.dropna()
        
        return series
    
    def find_optimal_diff_order(self, max_diff=3):
        """
        寻找最优差分阶数使序列平稳
        
        参数:
            max_diff: 最大差分阶数
            
        返回:
            dict: 最优差分阶数及检验结果
        """
        results = []
        
        for d in range(max_diff + 1):
            if d == 0:
                diff_series = self.series
            else:
                diff_series = self.difference_series(order=d)
            
            if len(diff_series) < 10:  # 数据量不足
                break
            
            adf_result = self.stationarity_tester.adf_test(diff_series)
            kpss_result = self.stationarity_tester.kpss_test(diff_series)
            
            results.append({
                'diff_order': d,
                'adf_pvalue': adf_result['p_value'],
                'kpss_pvalue': kpss_result['p_value'],
                'is_stationary': adf_result['is_stationary'] and kpss_result['is_stationary']
            })
            
            # 如果已经平稳，停止搜索
            if adf_result['is_stationary'] and kpss_result['is_stationary']:
                break
        
        # 找到第一个使序列平稳的差分阶数
        optimal = None
        for r in results:
            if r['is_stationary']:
                optimal = r
                break
        
        if optimal is None:
            # 如果没有完全平稳的，选择ADF检验p值最小的
            optimal = min(results, key=lambda x: x['adf_pvalue'])
        
        return {
            'optimal_order': optimal['diff_order'],
            'all_results': results
        }
    
    def plot_time_series(self, save_path=None):
        """
        绘制时间序列图
        
        参数:
            save_path: 保存路径
        """
        fig, axes = plt.subplots(2, 2, figsize=(14, 10))
        
        # 原始序列
        ax1 = axes[0, 0]
        ax1.plot(self.series.index, self.series.values, 'b-', linewidth=1)
        ax1.set_title(f'{self.target_col} 原始序列时序图', fontsize=12)
        ax1.set_xlabel('时间')
        ax1.set_ylabel('数值')
        ax1.grid(True, alpha=0.3)
        
        # 一阶差分序列
        ax2 = axes[0, 1]
        diff1 = self.difference_series(order=1)
        ax2.plot(diff1.index, diff1.values, 'g-', linewidth=1)
        ax2.set_title(f'{self.target_col} 一阶差分序列时序图', fontsize=12)
        ax2.set_xlabel('时间')
        ax2.set_ylabel('差分值')
        ax2.axhline(y=0, color='r', linestyle='--', alpha=0.5)
        ax2.grid(True, alpha=0.3)
        
        # 直方图和密度图
        ax3 = axes[1, 0]
        ax3.hist(self.series.values, bins=30, density=True, alpha=0.7, color='steelblue')
        ax3.set_title(f'{self.target_col} 分布直方图', fontsize=12)
        ax3.set_xlabel('数值')
        ax3.set_ylabel('频率密度')
        
        # Q-Q图
        ax4 = axes[1, 1]
        stats.probplot(self.series.values, dist="norm", plot=ax4)
        ax4.set_title(f'{self.target_col} 正态Q-Q图', fontsize=12)
        ax4.grid(True, alpha=0.3)
        
        plt.tight_layout()
        
        if save_path:
            plt.savefig(save_path, dpi=300, bbox_inches='tight')
        
        return fig
    
    def plot_acf_pacf(self, series=None, save_path=None, lags=None):
        """
        绘制ACF和PACF图
        
        参数:
            series: 时间序列，若为None则使用原始序列
            save_path: 保存路径
            lags: 滞后阶数
        """
        if series is None:
            series = self.series
        
        if lags is None:
            lags = min(40, len(series) // 2 - 1)
        
        fig, axes = plt.subplots(1, 2, figsize=(14, 5))
        
        # ACF图
        ax1 = axes[0]
        acf_values, conf_int = self.acf_analyzer.calculate_acf(series, nlags=lags)
        lags_range = range(len(acf_values))
        
        ax1.bar(lags_range, acf_values, width=0.3, color='steelblue', alpha=0.7)
        ax1.axhline(y=0, color='black', linestyle='-', linewidth=0.5)
        ax1.axhline(y=conf_int, color='red', linestyle='--', linewidth=1, label='95%置信区间')
        ax1.axhline(y=-conf_int, color='red', linestyle='--', linewidth=1)
        ax1.set_title('自相关函数 (ACF)', fontsize=12)
        ax1.set_xlabel('滞后阶数')
        ax1.set_ylabel('自相关系数')
        ax1.legend()
        ax1.grid(True, alpha=0.3)
        
        # PACF图
        ax2 = axes[1]
        pacf_values, conf_int = self.acf_analyzer.calculate_pacf(series, nlags=lags)
        lags_range = range(len(pacf_values))
        
        ax2.bar(lags_range, pacf_values, width=0.3, color='darkgreen', alpha=0.7)
        ax2.axhline(y=0, color='black', linestyle='-', linewidth=0.5)
        ax2.axhline(y=conf_int, color='red', linestyle='--', linewidth=1, label='95%置信区间')
        ax2.axhline(y=-conf_int, color='red', linestyle='--', linewidth=1)
        ax2.set_title('偏自相关函数 (PACF)', fontsize=12)
        ax2.set_xlabel('滞后阶数')
        ax2.set_ylabel('偏自相关系数')
        ax2.legend()
        ax2.grid(True, alpha=0.3)
        
        plt.tight_layout()
        
        if save_path:
            plt.savefig(save_path, dpi=300, bbox_inches='tight')
        
        return fig
    
    def generate_report(self):
        """
        生成完整的探索性分析报告
        
        返回:
            dict: 完整分析报告
        """
        report = {
            '描述性统计': self.descriptive_statistics(),
            '平稳性检验': self.stationarity_tester.comprehensive_test(self.series, self.target_col),
            '最优差分阶数': self.find_optimal_diff_order(),
            '白噪声检验': self.acf_analyzer.ljung_box_test(self.series)
        }
        
        return report


if __name__ == '__main__':
    # 测试代码
    from data_loader import DataLoader
    
    print("=" * 60)
    print("探索性数据分析模块测试")
    print("=" * 60)
    
    loader = DataLoader()
    gdp_df = loader.load_gdp_data()
    
    # 创建分析对象
    analyzer = ExploratoryAnalysis(gdp_df, 'gdp')
    
    # 描述性统计
    print("\n描述性统计:")
    stats = analyzer.descriptive_statistics()
    for key, value in stats.items():
        print(f"  {key}: {value:.4f}" if isinstance(value, float) else f"  {key}: {value}")
    
    # 平稳性检验
    print("\n平稳性检验:")
    stationarity = analyzer.stationarity_tester.comprehensive_test(gdp_df['gdp'], 'GDP')
    print(f"  ADF检验p值: {stationarity['adf_result']['p_value']:.6f}")
    print(f"  KPSS检验p值: {stationarity['kpss_result']['p_value']:.6f}")
    print(f"  综合结论: {stationarity['overall_conclusion']}")
    
    # 最优差分阶数
    print("\n最优差分阶数分析:")
    optimal = analyzer.find_optimal_diff_order()
    print(f"  最优差分阶数: d={optimal['optimal_order']}")
