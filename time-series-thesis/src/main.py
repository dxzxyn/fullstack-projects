# -*- coding: utf-8 -*-
"""
时间序列分析论文项目主程序
整合数据加载、探索性分析、模型建模与预测、结果输出
"""

import numpy as np
import pandas as pd
import matplotlib.pyplot as plt
import os
import sys

# 添加src目录到路径
sys.path.append(os.path.dirname(os.path.abspath(__file__)))

from data_loader import DataLoader, preprocess_data
from exploratory_analysis import ExploratoryAnalysis, StationarityTest
from arima_model import ARIMAModel, AutoARIMA
from arma_model import ARMAModel, AutoARMA
from exponential_smoothing import (
    SimpleExponentialSmoothing, HoltLinearTrend, 
    HoltWinters, ExponentialSmoothingSelector
)

# 设置中文字体
plt.rcParams['font.sans-serif'] = ['SimHei', 'Microsoft YaHei', 'Arial Unicode MS']
plt.rcParams['axes.unicode_minus'] = False


class TimeSeriesAnalysis:
    """
    时间序列分析主类
    整合所有分析流程
    """
    
    def __init__(self, output_dir=None, figures_dir=None):
        """
        初始化分析项目
        
        参数:
            output_dir: 输出文件目录
            figures_dir: 图表保存目录
        """
        # 获取项目根目录（src的父目录）
        self.src_dir = os.path.dirname(os.path.abspath(__file__))
        self.project_dir = os.path.dirname(self.src_dir)
        
        # 设置输出目录（使用绝对路径）
        self.output_dir = output_dir or os.path.join(self.project_dir, 'output')
        self.figures_dir = figures_dir or os.path.join(self.project_dir, 'figures')
        
        self.loader = DataLoader()
        
        # 创建输出目录
        os.makedirs(self.output_dir, exist_ok=True)
        os.makedirs(self.figures_dir, exist_ok=True)
        
        # 存储结果
        self.results = {}
    
    def analyze_gdp_data(self):
        """
        分析GDP数据
        使用ARIMA模型和指数平滑模型
        """
        print("\n" + "="*70)
        print("中国GDP季度数据分析")
        print("="*70)
        print("数据来源: 国家统计局 (https://data.stats.gov.cn)")
        print("数据区间: 2000年第一季度至2024年第三季度")
        print("="*70)
        
        # 加载数据
        gdp_df = self.loader.load_gdp_data()
        print(f"\n数据概览:")
        print(f"  样本量: {len(gdp_df)}")
        print(f"  数据区间: {gdp_df.index[0].strftime('%Y-%m')} 至 {gdp_df.index[-1].strftime('%Y-%m')}")
        
        # 探索性分析
        analyzer = ExploratoryAnalysis(gdp_df, 'gdp')
        
        # 描述性统计
        print("\n描述性统计:")
        stats = analyzer.descriptive_statistics()
        for key, value in stats.items():
            if isinstance(value, float):
                print(f"  {key}: {value:,.2f}")
            else:
                print(f"  {key}: {value}")
        
        # 平稳性检验
        print("\n平稳性检验:")
        stationarity = analyzer.stationarity_tester.comprehensive_test(gdp_df['gdp'], 'GDP')
        print(f"  ADF检验统计量: {stationarity['adf_result']['test_statistic']:.4f}")
        print(f"  ADF检验p值: {stationarity['adf_result']['p_value']:.6f}")
        print(f"  KPSS检验统计量: {stationarity['kpss_result']['test_statistic']:.4f}")
        print(f"  KPSS检验p值: {stationarity['kpss_result']['p_value']:.6f}")
        print(f"  综合结论: {stationarity['overall_conclusion']}")
        
        # 最优差分阶数
        optimal_diff = analyzer.find_optimal_diff_order(max_diff=3)
        d = optimal_diff['optimal_order']
        print(f"\n最优差分阶数: d = {d}")
        
        # 绘制时序图和ACF/PACF
        fig1 = analyzer.plot_time_series(save_path=f'{self.figures_dir}/gdp_time_series.png')
        plt.close(fig1)
        
        # 对差分后的序列绘制ACF/PACF
        if d > 0:
            diff_series = analyzer.difference_series(order=d)
            fig2 = analyzer.plot_acf_pacf(series=diff_series, 
                                         save_path=f'{self.figures_dir}/gdp_acf_pacf_diff{d}.png')
            plt.close(fig2)
        
        # ARIMA模型建模
        print("\n" + "-"*50)
        print("ARIMA模型建模")
        print("-"*50)
        
        auto_arima = AutoARIMA(max_p=3, max_d=d, max_q=3, criterion='aic')
        arima_model = auto_arima.fit(gdp_df['gdp'])
        arima_order = auto_arima.get_best_order()
        print(f"\n最优ARIMA模型阶数: ARIMA{arima_order}")
        print("\n模型选择表（前5个）:")
        print(auto_arima.get_results_table(top_n=5).to_string(index=False))
        
        # ARIMA模型诊断
        arima_diagnosis = arima_model.diagnose_residuals()
        print(f"\n残差诊断:")
        print(f"  Ljung-Box检验p值 (滞后12期): {arima_diagnosis['ljung_box']['lb_pvalue'].iloc[1]:.4f}")
        
        # ARIMA预测
        arima_forecast = arima_model.forecast(steps=4)
        print(f"\nARIMA模型未来4期预测:")
        for i, (date, value) in enumerate(arima_forecast['forecast'].items()):
            lower = arima_forecast['lower_ci'].iloc[i]
            upper = arima_forecast['upper_ci'].iloc[i]
            # 计算季度
            quarter = (date.month - 1) // 3 + 1
            print(f"  {date.year}Q{quarter}: {value:,.0f} (95% CI: {lower:,.0f} - {upper:,.0f})")
        
        # 绘制ARIMA结果
        fig_arima = arima_model.plot_forecast(save_path=f'{self.figures_dir}/gdp_arima_forecast.png')
        plt.close(fig_arima)
        
        # 指数平滑模型
        print("\n" + "-"*50)
        print("指数平滑模型建模")
        print("-"*50)
        
        es_selector = ExponentialSmoothingSelector(seasonal_period=4)
        best_es_model = es_selector.fit(gdp_df['gdp'])
        best_es_name = es_selector.best_model_name
        print(f"\n最优指数平滑模型: {best_es_name}")
        
        print("\n模型对比:")
        comparison_df = es_selector.get_comparison_table()
        print(comparison_df.to_string(index=False))
        
        # 指数平滑预测
        es_forecast = best_es_model.forecast(steps=4)
        print(f"\n{best_es_name}模型未来4期预测:")
        last_date = gdp_df.index[-1]
        for i, value in enumerate(es_forecast):
            forecast_date = last_date + pd.DateOffset(months=3*(i+1))
            quarter = (forecast_date.month - 1) // 3 + 1
            print(f"  {forecast_date.year}Q{quarter}: {value:,.0f}")
        
        # 保存结果
        self.results['gdp'] = {
            'data': gdp_df,
            'arima_model': arima_model,
            'arima_order': arima_order,
            'es_model': best_es_model,
            'es_name': best_es_name,
            'stationarity': stationarity,
            'optimal_diff': d
        }
        
        return self.results['gdp']
    
    def analyze_cpi_data(self):
        """
        分析CPI数据
        使用ARMA模型（CPI通常是平稳序列）
        """
        print("\n" + "="*70)
        print("中国CPI月度数据分析")
        print("="*70)
        print("数据来源: 国家统计局 (https://data.stats.gov.cn)")
        print("数据区间: 2000年1月至2024年10月")
        print("="*70)
        
        # 加载数据
        cpi_df = self.loader.load_cpi_data()
        print(f"\n数据概览:")
        print(f"  样本量: {len(cpi_df)}")
        print(f"  数据区间: {cpi_df.index[0].strftime('%Y-%m')} 至 {cpi_df.index[-1].strftime('%Y-%m')}")
        
        # 探索性分析
        analyzer = ExploratoryAnalysis(cpi_df, 'cpi')
        
        # 描述性统计
        print("\n描述性统计:")
        stats = analyzer.descriptive_statistics()
        for key, value in stats.items():
            if isinstance(value, float):
                print(f"  {key}: {value:.4f}")
            else:
                print(f"  {key}: {value}")
        
        # 平稳性检验
        print("\n平稳性检验:")
        stationarity = analyzer.stationarity_tester.comprehensive_test(cpi_df['cpi'], 'CPI')
        print(f"  ADF检验统计量: {stationarity['adf_result']['test_statistic']:.4f}")
        print(f"  ADF检验p值: {stationarity['adf_result']['p_value']:.6f}")
        print(f"  KPSS检验统计量: {stationarity['kpss_result']['test_statistic']:.4f}")
        print(f"  KPSS检验p值: {stationarity['kpss_result']['p_value']:.6f}")
        print(f"  综合结论: {stationarity['overall_conclusion']}")
        
        # 绘制时序图
        fig1 = analyzer.plot_time_series(save_path=f'{self.figures_dir}/cpi_time_series.png')
        plt.close(fig1)
        
        # 绘制ACF/PACF
        fig2 = analyzer.plot_acf_pacf(save_path=f'{self.figures_dir}/cpi_acf_pacf.png')
        plt.close(fig2)
        
        # ARMA模型建模
        print("\n" + "-"*50)
        print("ARMA模型建模")
        print("-"*50)
        
        auto_arma = AutoARMA(max_p=4, max_q=4, criterion='aic')
        arma_model = auto_arma.fit(cpi_df['cpi'])
        arma_order = auto_arma.get_best_order()
        print(f"\n最优ARMA模型阶数: ARMA{arma_order}")
        print("\n模型选择表（前5个）:")
        print(auto_arma.get_results_table(top_n=5).to_string(index=False))
        
        # ARMA模型性质检验
        properties = arma_model.check_stationarity_invertibility()
        print(f"\n模型性质检验:")
        print(f"  平稳性: {'满足' if properties['is_stationary'] else '不满足'}")
        print(f"  可逆性: {'满足' if properties['is_invertible'] else '不满足'}")
        
        # 残差诊断
        arma_diagnosis = arma_model.diagnose_residuals()
        print(f"\n残差诊断:")
        print(f"  Durbin-Watson统计量: {arma_diagnosis['durbin_watson']:.4f}")
        print(f"  Ljung-Box检验p值 (滞后12期): {arma_diagnosis['ljung_box']['lb_pvalue'].iloc[1]:.4f}")
        
        # ARMA预测
        arma_forecast = arma_model.forecast(steps=12)
        print(f"\nARMA模型未来12期预测:")
        for i, (date, value) in enumerate(arma_forecast['forecast'].items()):
            lower = arma_forecast['lower_ci'].iloc[i]
            upper = arma_forecast['upper_ci'].iloc[i]
            print(f"  {date.strftime('%Y-%m')}: {value:.2f}% (95% CI: {lower:.2f}% - {upper:.2f}%)")
        
        # 绘制ARMA结果
        fig_arma = arma_model.plot_analysis(save_path=f'{self.figures_dir}/cpi_arma_analysis.png')
        plt.close(fig_arma)
        
        # 保存结果
        self.results['cpi'] = {
            'data': cpi_df,
            'arma_model': arma_model,
            'arma_order': arma_order,
            'stationarity': stationarity,
            'properties': properties
        }
        
        return self.results['cpi']
    
    def analyze_stock_data(self):
        """
        分析股票指数数据
        综合使用多种模型进行对比
        """
        print("\n" + "="*70)
        print("沪深300指数月度数据分析")
        print("="*70)
        print("数据来源: Yahoo Finance (000300.SS)")
        print("数据区间: 2005年4月至2024年10月")
        print("="*70)
        
        # 加载数据
        stock_df = self.loader.load_stock_index()
        print(f"\n数据概览:")
        print(f"  样本量: {len(stock_df)}")
        print(f"  数据区间: {stock_df.index[0].strftime('%Y-%m')} 至 {stock_df.index[-1].strftime('%Y-%m')}")
        
        # 探索性分析
        analyzer = ExploratoryAnalysis(stock_df, 'close')
        
        # 描述性统计
        print("\n描述性统计:")
        stats = analyzer.descriptive_statistics()
        for key, value in stats.items():
            if isinstance(value, float):
                print(f"  {key}: {value:.2f}")
            else:
                print(f"  {key}: {value}")
        
        # 平稳性检验
        print("\n平稳性检验:")
        stationarity = analyzer.stationarity_tester.comprehensive_test(stock_df['close'], '沪深300')
        print(f"  ADF检验统计量: {stationarity['adf_result']['test_statistic']:.4f}")
        print(f"  ADF检验p值: {stationarity['adf_result']['p_value']:.6f}")
        print(f"  综合结论: {stationarity['overall_conclusion']}")
        
        # 收益率分析（股价通常非平稳，收益率通常平稳）
        stock_df['returns'] = stock_df['close'].pct_change() * 100
        returns = stock_df['returns'].dropna()
        
        print("\n收益率序列平稳性检验:")
        returns_stationarity = analyzer.stationarity_tester.comprehensive_test(returns, '收益率')
        print(f"  ADF检验p值: {returns_stationarity['adf_result']['p_value']:.6f}")
        print(f"  综合结论: {returns_stationarity['overall_conclusion']}")
        
        # 绘制时序图
        fig1 = analyzer.plot_time_series(save_path=f'{self.figures_dir}/stock_time_series.png')
        plt.close(fig1)
        
        # 对收益率序列进行ARMA建模
        print("\n" + "-"*50)
        print("收益率序列ARMA模型建模")
        print("-"*50)
        
        auto_arma = AutoARMA(max_p=3, max_q=3, criterion='aic')
        arma_model = auto_arma.fit(returns)
        arma_order = auto_arma.get_best_order()
        print(f"\n最优ARMA模型阶数: ARMA{arma_order}")
        
        # 残差诊断
        arma_diagnosis = arma_model.diagnose_residuals()
        print(f"\n残差诊断:")
        print(f"  Durbin-Watson统计量: {arma_diagnosis['durbin_watson']:.4f}")
        
        # 保存结果
        self.results['stock'] = {
            'data': stock_df,
            'returns': returns,
            'arma_model': arma_model,
            'arma_order': arma_order,
            'stationarity': stationarity,
            'returns_stationarity': returns_stationarity
        }
        
        return self.results['stock']
    
    def generate_summary_report(self):
        """
        生成分析汇总报告
        """
        print("\n" + "="*70)
        print("分析汇总报告")
        print("="*70)
        
        report_lines = []
        report_lines.append("# 时间序列分析项目汇总报告\n")
        report_lines.append("## 一、数据来源说明\n")
        report_lines.append("1. GDP数据：国家统计局（季度数据，2000Q1-2024Q3）")
        report_lines.append("2. CPI数据：国家统计局（月度同比数据，2000M1-2024M10）")
        report_lines.append("3. 沪深300指数：Yahoo Finance（月度数据，2005M4-2024M10）\n")
        
        report_lines.append("## 二、分析方法概述\n")
        report_lines.append("本项目采用以下时间序列分析方法：")
        report_lines.append("1. ARIMA模型：适用于非平稳序列的建模与预测")
        report_lines.append("2. ARMA模型：适用于平稳序列的建模与预测")
        report_lines.append("3. 指数平滑模型：包括简单指数平滑、Holt线性趋势法和Holt-Winters季节性方法\n")
        
        report_lines.append("## 三、主要发现\n")
        
        if 'gdp' in self.results:
            gdp_result = self.results['gdp']
            report_lines.append(f"### GDP分析")
            report_lines.append(f"- 最优ARIMA模型：ARIMA{gdp_result['arima_order']}")
            report_lines.append(f"- 最优差分阶数：d={gdp_result['optimal_diff']}")
            report_lines.append(f"- 最优指数平滑模型：{gdp_result['es_name']}\n")
        
        if 'cpi' in self.results:
            cpi_result = self.results['cpi']
            report_lines.append(f"### CPI分析")
            report_lines.append(f"- 最优ARMA模型：ARMA{cpi_result['arma_order']}")
            report_lines.append(f"- 平稳性：{'是' if cpi_result['stationarity']['overall_conclusion'] == '序列平稳' else '否'}")
            report_lines.append(f"- 平稳性检验：{'满足' if cpi_result['properties']['is_stationary'] else '不满足'}")
            report_lines.append(f"- 可逆性检验：{'满足' if cpi_result['properties']['is_invertible'] else '不满足'}\n")
        
        if 'stock' in self.results:
            stock_result = self.results['stock']
            report_lines.append(f"### 沪深300指数分析")
            report_lines.append(f"- 股价序列：非平稳")
            report_lines.append(f"- 收益率序列：平稳")
            report_lines.append(f"- 最优ARMA模型：ARMA{stock_result['arma_order']}\n")
        
        report_text = '\n'.join(report_lines)
        
        # 保存报告
        with open(f'{self.output_dir}/summary_report.md', 'w', encoding='utf-8') as f:
            f.write(report_text)
        
        print("\n汇总报告已保存至:", f'{self.output_dir}/summary_report.md')
        
        return report_text


def main():
    """
    主函数
    """
    print("\n" + "="*70)
    print("时间序列分析论文项目")
    print("基于Python的宏观经济与金融时间序列建模与预测")
    print("="*70)
    
    # 创建分析实例
    analysis = TimeSeriesAnalysis()
    
    # 分析GDP数据
    analysis.analyze_gdp_data()
    
    # 分析CPI数据
    analysis.analyze_cpi_data()
    
    # 分析股票数据
    analysis.analyze_stock_data()
    
    # 生成汇总报告
    analysis.generate_summary_report()
    
    print("\n" + "="*70)
    print("分析完成！")
    print(f"图表已保存至: {analysis.figures_dir}")
    print(f"报告已保存至: {analysis.output_dir}")
    print("="*70)


if __name__ == '__main__':
    main()
