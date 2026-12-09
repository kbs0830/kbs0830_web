// 作品「school」的英文版（2026-12-09 從 en/projects.ts 拆出來；順序在 ../projects.ts）
import type { Route } from "next";
import type { ProjectDetail } from "../../projects.ts";

export default {
  intro:
    "Assignments, exam practice and final reports from my university courses, organised by course. The more complete ones have their own course project pages above (yen exchange rates, expense tracker, air-quality classification, SQL analysis, churn preprocessing, moving-average backtest); this page covers the rest.",
  sections: [
    {
      heading: "Web basics (HTML / CSS / PHP)",
      body: [
        "Weekly exercises: forms, tables, CSS layouts",
        "Final project: a responsive site for a fictional restaurant, the \"Capybara Dining Center\", switching between phone, tablet and desktop column widths with media queries",
        "Exam practice: create, read, update and delete with a front-end fetch and PHP (PDO)",
        "Themed exercise: a bakery shop (PHP + MySQL, 5 tables: members, products, news, orders, order items) — passwords hashed with bcrypt at sign-up, the cart kept in the session, checkout writing the order first and then each order item, and every SQL statement prepared",
      ],
      images: [
        {
          src: "/image/projects/school-capybara.jpg",
          alt: "The Capybara Dining Center site at desktop, tablet and phone widths: three columns, two columns, one column",
          caption: "The final project's layout at 1280 / 768 / 390 px (captured in a real browser on 2026-11-25)",
          width: 1600,
          height: 1000,
        },
      ],
    },
    {
      heading: "Programming II",
      body: [
        "Weekly assignments: basics such as validating the check digit of a Taiwanese ID number",
        "Final exam review: functions, classes and polymorphism (payment methods, a shopping cart), NumPy array operations",
      ],
    },
    {
      heading: "Programming III",
      body: [
        "All six midterm questions were object-oriented: classes and inheritance (restaurant → ice cream shop, user → administrator) plus three design patterns — abstract factory (petrol and electric car factories each building sedans and trucks), decorator and template method",
        "Class exercises: getting started with PyQt5 — creating a window, the event loop, QVBoxLayout, wiring a button's clicked signal to close the window",
        "Group final project: a personal expense tracker (PyQt5 + CSV + Matplotlib)",
      ],
      links: [{ href: "/projects/expense-tracker" as Route, label: "See the expense tracker project →" }],
    },
    {
      heading: "Databases",
      body: [
        "30+ business analysis queries on a 17-table sample company database (yearly and quarterly sales, overtime pay, perfect-attendance lists, product margins…), one .sql file per query named after the question",
        "Also compiled a cheat sheet of SQL functions, a final-exam question bank, mock exams and revision notes",
      ],
      links: [{ href: "/projects/sql-analysis" as Route, label: "See the SQL analysis project →" }],
    },
    {
      heading: "Data analysis",
      body: [
        "Big Data Warehousing midterm: nine coding questions reading CSV, JSON and SQLite with pandas and plotting with matplotlib — for example Taipei's daily highs in January 2017, the sampling intervals of solar measurement data, and a pie chart of sales shares for five popular video games; the main program runs all nine at once with ThreadPoolExecutor",
        "Big Data Warehousing final: a yen exchange rate analysis system (parallel scrapers for six banks + buying advice)",
        "Orange midterm: distributions of monthly call minutes and subscribers for each mobile carrier",
        "Orange final: five classifiers predicting air-quality categories",
        "Investment decisions: TSMC daily returns with ffn and multi-threaded reading of price files; the moving-average strategy later became a full backtest",
      ],
      links: [
        { href: "/projects/yen-rate-analyzer" as Route, label: "Yen exchange rate analyzer →" },
        { href: "/projects/aqi-classification" as Route, label: "Air-quality classification →" },
        { href: "/projects/ma-backtest" as Route, label: "Moving-average crossover backtest →" },
      ],
    },
    {
      heading: "AI & deep learning",
      body: [
        "The final project was FoodLens Advisor: YOLOv8 recognises food in the browser so images never leave the device, and only text labels go to Gemini for nutrition analysis",
      ],
      links: [{ href: "/projects/foodlens-advisor" as Route, label: "See the FoodLens Advisor project →" }],
    },
  ],
  context: "Private repository; student IDs, names and other personal details in the reports are not published.",
} satisfies ProjectDetail;
