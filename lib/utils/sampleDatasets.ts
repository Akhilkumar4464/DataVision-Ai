import { ParsedData } from './dataParser';

export interface SampleDataset {
  id: string;
  name: string;
  badge: string;
  description: string;
  highlights: string[];
  data: ParsedData;
}

export const SAMPLE_DATASETS: SampleDataset[] = [
  {
    id: 'saas-growth',
    name: 'SaaS Revenue & Growth',
    badge: 'Time Series • 18 Months',
    description: 'Monthly MRR, customer acquisition, churn, marketing spend, and net profit across enterprise & SMB cohorts.',
    highlights: ['Strong upward MRR trend', 'Churn spike anomaly', 'CAC vs Profit driver'],
    data: {
      columns: ['Month', 'Segment', 'MRR', 'New_Customers', 'Churn_Rate', 'Marketing_Spend', 'Operating_Profit'],
      rows: [
        ['2025-01', 'SMB', '42000', '34', '4.2', '12000', '8400'],
        ['2025-02', 'SMB', '45500', '38', '3.9', '13200', '9800'],
        ['2025-03', 'Mid-Market', '51200', '41', '3.5', '14500', '12600'],
        ['2025-04', 'Mid-Market', '55800', '44', '3.2', '15000', '14900'],
        ['2025-05', 'Enterprise', '63400', '49', '2.8', '16800', '18200'],
        ['2025-06', 'Enterprise', '68900', '53', '2.6', '17500', '21400'],
        ['2025-07', 'SMB', '61500', '31', '7.8', '21500', '9100'],
        ['2025-08', 'Mid-Market', '74200', '57', '2.7', '18400', '23800'],
        ['2025-09', 'Enterprise', '82500', '62', '2.3', '19600', '28900'],
        ['2025-10', 'Enterprise', '89400', '66', '2.1', '20500', '32400'],
        ['2025-11', 'Mid-Market', '94800', '71', '2.2', '22000', '34100'],
        ['2025-12', 'Enterprise', '104600', '79', '1.9', '24200', '39800'],
        ['2026-01', 'Enterprise', '112300', '82', '1.8', '25000', '43500'],
        ['2026-02', 'Mid-Market', '118900', '86', '2.0', '26100', '46200'],
        ['2026-03', 'Enterprise', '129400', '94', '1.7', '27500', '52100'],
        ['2026-04', 'Enterprise', '138200', '98', '1.6', '28900', '57400'],
        ['2026-05', 'Mid-Market', '146500', '103', '1.8', '30200', '60900'],
        ['2026-06', 'Enterprise', '159800', '114', '1.5', '32400', '68700'],
      ],
      metadata: {
        fileName: 'saas_growth_metrics.csv',
        fileType: 'csv',
        rowCount: 18,
        columnCount: 7,
      },
    },
  },
  {
    id: 'ecommerce-retail',
    name: 'E-Commerce Sales & Margin',
    badge: 'Multi-Segment • 24 Records',
    description: 'Regional product performance across categories with discount rates, revenue, unit volume, and profit margins.',
    highlights: ['Pareto category concentration', 'Discount erosion on profit', 'Outlier order spike'],
    data: {
      columns: ['Region', 'Category', 'Quarter', 'Units_Sold', 'Discount_Pct', 'Revenue', 'Profit'],
      rows: [
        ['North America', 'Electronics', 'Q1', '420', '5', '126000', '37800'],
        ['North America', 'Software', 'Q1', '310', '4', '93000', '55800'],
        ['Europe', 'Electronics', 'Q1', '280', '8', '81200', '21100'],
        ['Europe', 'Home Office', 'Q1', '195', '10', '39000', '9750'],
        ['APAC', 'Electronics', 'Q1', '350', '6', '101500', '28400'],
        ['APAC', 'Accessories', 'Q1', '510', '12', '35700', '8900'],
        ['North America', 'Electronics', 'Q2', '465', '5', '139500', '41850'],
        ['North America', 'Software', 'Q2', '360', '3', '111600', '69200'],
        ['Europe', 'Software', 'Q2', '240', '5', '74400', '44600'],
        ['Europe', 'Accessories', 'Q2', '430', '28', '25800', '1800'],
        ['APAC', 'Home Office', 'Q2', '230', '9', '46000', '12400'],
        ['LATAM', 'Accessories', 'Q2', '290', '18', '18850', '2450'],
        ['North America', 'Home Office', 'Q3', '310', '7', '65100', '19500'],
        ['North America', 'Software', 'Q3', '410', '2', '131200', '84000'],
        ['Europe', 'Electronics', 'Q3', '330', '7', '95700', '26800'],
        ['APAC', 'Software', 'Q3', '390', '4', '120900', '74900'],
        ['LATAM', 'Electronics', 'Q3', '175', '15', '47250', '8500'],
        ['North America', 'Electronics', 'Q4', '690', '6', '213900', '66300'],
        ['North America', 'Software', 'Q4', '480', '3', '158400', '102900'],
        ['Europe', 'Software', 'Q4', '340', '4', '108800', '68500'],
        ['APAC', 'Electronics', 'Q4', '490', '8', '142100', '39800'],
        ['APAC', 'Accessories', 'Q4', '620', '35', '34100', '1100'],
        ['LATAM', 'Home Office', 'Q4', '145', '14', '27550', '5200'],
        ['Europe', 'Home Office', 'Q4', '260', '11', '52000', '13500'],
      ],
      metadata: {
        fileName: 'ecommerce_regional_sales.csv',
        fileType: 'csv',
        rowCount: 24,
        columnCount: 7,
      },
    },
  },
  {
    id: 'marketing-funnel',
    name: 'Marketing Channel Attribution',
    badge: 'Performance • 16 Campaigns',
    description: 'Cross-channel ad spend, impressions, clicks, qualified leads, conversions, and attributed revenue.',
    highlights: ['ROAS efficiency spread', 'Spend vs Revenue correlation', 'Underperforming channel alert'],
    data: {
      columns: ['Channel', 'Campaign', 'Ad_Spend', 'Clicks', 'Leads', 'Conversions', 'Attributed_Revenue'],
      rows: [
        ['Organic Search', 'SEO Content Hub', '4200', '18500', '920', '184', '55200'],
        ['Organic Search', 'Product Comparison', '3800', '14200', '780', '162', '48600'],
        ['Paid Search', 'High-Intent Brand', '11500', '22400', '1120', '210', '67200'],
        ['Paid Search', 'Competitor Keywords', '16800', '15900', '640', '96', '28800'],
        ['LinkedIn Ads', 'Enterprise ABM', '19400', '8400', '510', '118', '70800'],
        ['LinkedIn Ads', 'CTO Webinar', '12200', '6200', '390', '74', '40700'],
        ['Email Nurture', 'Lifecycle Drip', '1800', '9800', '610', '145', '43500'],
        ['Email Nurture', 'Q4 Winback', '2100', '11200', '690', '158', '47400'],
        ['Meta Social', 'Retargeting Dynamic', '8900', '26400', '740', '132', '35600'],
        ['Meta Social', 'Broad Awareness', '24500', '34000', '410', '38', '9500'],
        ['Partner Referral', 'Agency Co-Marketing', '5500', '7100', '460', '124', '49600'],
        ['Partner Referral', 'Tech Integrations', '4900', '6500', '410', '112', '44800'],
        ['YouTube Video', 'Product Walkthrough', '13600', '19800', '490', '69', '22100'],
        ['Events', 'Cloud Summit Booth', '28000', '4200', '380', '89', '58400'],
        ['Paid Search', 'Retargeting RLSA', '7400', '16100', '830', '168', '53700'],
        ['Email Nurture', 'Product Launch VIP', '2400', '13600', '810', '196', '62700'],
      ],
      metadata: {
        fileName: 'marketing_attribution.csv',
        fileType: 'csv',
        rowCount: 16,
        columnCount: 7,
      },
    },
  },
];
