// 作品「churn-preprocessing」的英文版（2026-12-09 從 en/projects.ts 拆出來；順序在 ../projects.ts）
import type { ProjectDetail } from "../../projects.ts";

export default {
  caseStudy: {
    problem:
      "A Kaggle e-commerce customer churn dataset with 50,000 rows and 25 columns and a churn rate of about 29%. The assignment: handle missing values, outliers and categorical encoding — detecting before treating each one — and deliver a clean dataset and a report.",
    role: "Group assignment for the Big Data Business Analytics and Decision Making course.",
    decisions: [
      { what: "Treat missing values by how much is missing, instead of dropna", why: "Dropping would lose 64% of the rows; under 1% drops the row, 1–5% fills the median, and 5% or more fills the median plus a missing-flag column (missing app usage hours might mean the app was never installed)." },
      { what: "Fill with the median rather than the mean", why: "skew() confirmed that most behavioural columns are right-skewed." },
      { what: "Outliers: business sense first, statistics second", why: "Logical errors such as age 5, age 200 or negative purchase counts only set that cell to missing; extreme values beyond 1.5×IQR are capped at the bounds (winsorised) instead of deleted — big spenders are a real and important customer group." },
      { what: "Pick the encoding to fit each category", why: "Signup quarter has an order → ordinal mapping; gender and country have few values → one-hot (drop_first); city has 40 values → frequency encoding, to avoid 40 extra columns." },
    ],
    tradeoffs: [
      "Statistics (median, IQR) were computed on the full dataset; for modelling they should come from the training set only to avoid data leakage (the report says so)",
    ],
    results: [
      "Only 168 of 50,000 rows were dropped; everything else was imputed or winsorised and kept",
      "Every number in the report is actual program output",
    ],
  },
  intro:
    "A Kaggle e-commerce customer churn dataset with 50,000 rows, 25 columns and a churn rate of about 29%. The assignment had three parts — missing values, outliers and categorical encoding — each detected before being treated, ending with a clean dataset and a report.",
  sections: [
    {
      heading: "Missing values",
      body: [
        "14 columns had missing values (0.34% to 12%). Dropping them would lose 64% of the rows, so they were treated by level instead",
        "Under 1%: drop the row; 1–5%: fill the median; 5% or more: fill the median and add a missing-flag column (missing app usage hours might mean the app was never installed)",
        "Median rather than mean: skew() showed most behavioural columns are right-skewed",
      ],
    },
    {
      heading: "Outliers",
      body: [
        "First, business sense catches logical errors: age 5, age 200, negative purchase counts, ratios over 100% — 327 cells in total, each set to missing without dropping the whole row",
        "Then 1.5×IQR catches statistical extremes, capped at the bounds (winsorised) instead of deleted — high-value customers are a real and important group",
        "Rating-style columns (such as the number of payment methods, 1–5) and columns with IQR = 0 aren't capped; bounds on integer columns are rounded first so you never get \"11.5 purchases\"",
      ],
    },
    {
      heading: "Encoding",
      body: [
        "Signup quarter has an order → ordinal mapping 1–4",
        "Gender and country have few values → one-hot (drop_first to avoid the dummy-variable trap)",
        "City has 40 values → frequency encoding, avoiding 40 one-hot columns",
        "The report also states the limitation: statistics were computed on the full dataset, and for modelling they should come from the training set only to avoid data leakage",
      ],
    },
  ],
  context: "Group assignment for the Big Data Business Analytics and Decision Making course. The screenshot shows box plots produced by the code (six columns, before and after).",
} satisfies ProjectDetail;
