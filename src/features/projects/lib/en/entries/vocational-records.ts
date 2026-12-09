// 作品「vocational-records」的英文版（2026-12-09 從 en/projects.ts 拆出來；順序在 ../projects.ts）
import type { Route } from "next";
import type { ProjectDetail } from "../../projects.ts";

export default {
  intro:
    "Three years of lab reports from the IT program at Kaohsiung Municipal Chung-Cheng Industrial High School, taken from the learning portfolio I submitted when applying to university. From block-based programming (App Inventor) and text-based programming (VB.NET, C on Arduino) in the first year to digital logic, electronics and IoT in the second; the class projects have their own pages (the rubbish-collecting cart and the auto-following robot), and outside class there was the FRC robotics team.",
  sections: [
    {
      heading: "Programming",
      body: [
        "Information technology (App Inventor): phone apps built by dragging blocks — a fortune teller and a calculator",
        "Advanced programming lab (VB.NET): when classes moved online during the pandemic and in-person exams weren't possible, I built an online quiz program — the teacher updates questions in a text file and students answer them in the program",
      ],
    },
    {
      heading: "Hardware & control",
      body: [
        "Robotics lab (Arduino): a temperature controller that starts a fan above 26 °C and spins it faster as it gets hotter, driving the motor with PWM",
        "Electronics lab: a light-controlled LED circuit with a CMOS chip (CD4007) and a photoresistor",
        "Computer networking lab: the interface card circuit board from the Level B computer hardware certification — soldered, then controlled from a VB program that drives its LEDs",
      ],
    },
    {
      heading: "Digital logic",
      body: [
        "Programmable logic lab: on a CPLD in Verilog, from a half adder and full adder up to a 4-bit adder, then a BCD adder and a seven-segment display, with DIP switches as input",
      ],
    },
    {
      heading: "IoT",
      body: [
        "Microcontroller lab (ESP32): when a room's temperature or humidity goes out of range, it pushes an alert to a phone with LINE Notify over Wi-Fi, and uploads the readings to ThingSpeak for charts",
      ],
    },
    {
      heading: "Projects & activities",
      body: [
        "Second-year project: an automatic rubbish-collecting cart (team leader)",
        "Third-year project: the auto-following robot \"Little Follower\" — first place in the school project competition and an Excellence Award in the national Power Mechanical category",
        "FRC robotics team (Team 7527): alliance winner and Autonomous Award at a 2022 regional in New Taipei, and competed at the world championship in Houston",
        "Certification: Computer Hardware Repair, Level C",
      ],
      links: [
        { href: "/projects/trash-collector" as Route, label: "Rubbish-collecting cart →" },
        { href: "/projects/auto-following-robot" as Route, label: "Auto-following robot →" },
      ],
    },
  ],
  context: "Compiled from my university application portfolio (lab reports, project reports, certificates). Student IDs and the names of classmates and teachers in the reports are not published.",
} satisfies ProjectDetail;
