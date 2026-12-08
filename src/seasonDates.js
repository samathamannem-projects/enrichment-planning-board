// School-year dates. Activity days + milestone marks (Meet w/ Principal, Facilitron, Rosters) read
// from the hand-colored Mann calendar. PTSA events from the PTSA calendar; no-school from LWSD. No personal data.
export const SEASON_DATES = {
  "enrichment": [
    {
      "name": "Enrichment Fall 2026",
      "weeks": 12,
      "milestones": [
        {
          "label": "Send email to principal",
          "date": "2026-08-26"
        },
        {
          "label": "Enrollment opens",
          "date": "2026-09-13"
        },
        {
          "label": "Meet w/ principal",
          "date": "2026-09-16"
        },
        {
          "label": "Facilitron (building request)",
          "date": "2026-09-18"
        },
        {
          "label": "Enrollment closes",
          "date": "2026-09-23"
        },
        {
          "label": "Rosters to the school",
          "date": "2026-09-24"
        },
        {
          "label": "Classes start",
          "date": "2026-09-28"
        },
        {
          "label": "Session ends",
          "date": "2026-12-24"
        }
      ],
      "sessionsPerDay": {
        "Mon": 10,
        "Tue": 10,
        "Wed": 0,
        "Thu": 9,
        "Fri": 9
      },
      "flags": [
        {
          "type": "noclass",
          "note": "Leap Day - No School",
          "dates": [],
          "weekOf": "2026-10-12"
        },
        {
          "type": "noclass",
          "note": "11/11 - No School Veterans Day",
          "dates": [
            "2026-11-11"
          ],
          "weekOf": "2026-11-09"
        },
        {
          "type": "noclass",
          "note": "No Class Thanksgiving Week",
          "dates": [],
          "weekOf": "2026-11-23"
        }
      ]
    },
    {
      "name": "Enrichment Winter 2027",
      "weeks": 12,
      "milestones": [
        {
          "label": "Enrollment opens",
          "date": "2026-12-14"
        },
        {
          "label": "Meet w/ principal",
          "date": "2026-12-16"
        },
        {
          "label": "Facilitron (building request)",
          "date": "2026-12-18"
        },
        {
          "label": "Enrollment closes",
          "date": "2027-01-05"
        },
        {
          "label": "Rosters to the school",
          "date": "2027-01-07"
        },
        {
          "label": "Classes start",
          "date": "2027-01-11"
        },
        {
          "label": "Session ends",
          "date": "2027-04-02"
        }
      ],
      "sessionsPerDay": {
        "Mon": 10,
        "Tue": 11,
        "Wed": 11,
        "Thu": 10,
        "Fri": 9
      },
      "flags": [
        {
          "type": "noclass",
          "note": "1/18 MLK Day",
          "dates": [
            "2027-01-18"
          ],
          "weekOf": "2027-01-18"
        },
        {
          "type": "noclass",
          "note": "School Conferences (Jan 26, 28, 29) — no activities Wed Jan 27",
          "dates": [],
          "weekOf": "2027-01-25"
        },
        {
          "type": "noclass",
          "note": "Mid-Winter Break (Feb 11, 12)",
          "dates": [],
          "weekOf": "2027-02-08"
        },
        {
          "type": "noclass",
          "note": "Presidents Day (2/15)",
          "dates": [
            "2027-02-15"
          ],
          "weekOf": "2027-02-15"
        },
        {
          "type": "noclass",
          "note": "No School Leap Day (3/12)",
          "dates": [
            "2027-03-12"
          ],
          "weekOf": "2027-03-08"
        }
      ]
    },
    {
      "name": "Enrichment Spring 2027",
      "weeks": 7,
      "milestones": [
        {
          "label": "Enrollment opens",
          "date": "2027-03-22"
        },
        {
          "label": "Enrollment closes",
          "date": "2027-04-06"
        },
        {
          "label": "Meet w/ principal",
          "date": "2027-04-07"
        },
        {
          "label": "Rosters to the school",
          "date": "2027-04-08"
        },
        {
          "label": "Facilitron (building request)",
          "date": "2027-04-09"
        },
        {
          "label": "Classes start",
          "date": "2027-04-19"
        },
        {
          "label": "Session ends",
          "date": "2027-06-04"
        }
      ],
      "sessionsPerDay": {
        "Mon": 6,
        "Tue": 6,
        "Wed": 0,
        "Thu": 7,
        "Fri": 6
      },
      "flags": [
        {
          "type": "noclass",
          "note": "5/28 Leap Day",
          "dates": [
            "2027-05-28"
          ],
          "weekOf": "2027-05-24"
        },
        {
          "type": "noclass",
          "note": "5/31 Memorial Day 6/1 Snow Make up Day *Last Week of Classes*",
          "dates": [
            "2027-05-31",
            "2027-06-01"
          ],
          "weekOf": "2027-05-31"
        }
      ]
    }
  ],
  "music": {
    "name": "Music 2026\u201327",
    "start": "2026-09-21",
    "milestones": [
      {
        "label": "Enrollment opens",
        "date": "2026-09-07"
      },
      {
        "label": "Enrollment closes",
        "date": "2026-09-18"
      }
    ],
    "flags": [
      {
        "type": "noclass",
        "note": "No School - Leap Day",
        "dates": [],
        "weekOf": "2026-10-12"
      },
      {
        "type": "noclass",
        "note": "No School Veterans Day",
        "dates": [],
        "weekOf": "2026-11-09"
      },
      {
        "type": "noclass",
        "note": "No Enrichment Class Thanksgiving Week",
        "dates": [],
        "weekOf": "2026-11-23"
      },
      {
        "type": "noclass",
        "note": "Winter Break",
        "dates": [],
        "weekOf": "2026-12-21"
      },
      {
        "type": "noclass",
        "note": "No School - MLK Day",
        "dates": [],
        "weekOf": "2027-01-18"
      },
      {
        "type": "noclass",
        "note": "School Conferences",
        "dates": [],
        "weekOf": "2027-01-25"
      },
      {
        "type": "noclass",
        "note": "Midwinter Break",
        "dates": [],
        "weekOf": "2027-02-08"
      },
      {
        "type": "noclass",
        "note": "President's Day",
        "dates": [],
        "weekOf": "2027-02-15"
      },
      {
        "type": "noclass",
        "note": "No School - Leap Day",
        "dates": [],
        "weekOf": "2027-03-08"
      },
      {
        "type": "noclass",
        "note": "Spring Break",
        "dates": [],
        "weekOf": "2027-04-12"
      },
      {
        "type": "noclass",
        "note": "No School - Leap Day",
        "dates": [],
        "weekOf": "2027-05-24"
      },
      {
        "type": "noclass",
        "note": "No School - Memorial Day, Snow Make-up day?",
        "dates": [],
        "weekOf": "2027-05-31"
      },
      {
        "type": "noclass",
        "note": "LAST WEEK OF SCHOOL (No School - Juneteenth)",
        "dates": [],
        "weekOf": "2027-06-14"
      }
    ]
  },
  "calendar": {
    "monthsFrom": "2026-08",
    "monthsTo": "2027-06",
    "seasons": [
      "Fall 2026",
      "Winter 2027",
      "Spring 2027"
    ],
    "activity": {
      "Fall 2026": [
        "2026-09-28",
        "2026-09-29",
        "2026-10-01",
        "2026-10-02",
        "2026-10-05",
        "2026-10-06",
        "2026-10-08",
        "2026-10-09",
        "2026-10-12",
        "2026-10-13",
        "2026-10-19",
        "2026-10-20",
        "2026-10-22",
        "2026-10-23",
        "2026-10-26",
        "2026-10-27",
        "2026-10-29",
        "2026-10-30",
        "2026-11-02",
        "2026-11-03",
        "2026-11-05",
        "2026-11-06",
        "2026-11-09",
        "2026-11-10",
        "2026-11-12",
        "2026-11-13",
        "2026-11-16",
        "2026-11-17",
        "2026-11-19",
        "2026-11-20",
        "2026-11-30",
        "2026-12-01",
        "2026-12-03",
        "2026-12-04",
        "2026-12-07",
        "2026-12-08",
        "2026-12-10",
        "2026-12-11"
      ],
      "Winter 2027": [
        "2027-01-11",
        "2027-01-12",
        "2027-01-13",
        "2027-01-14",
        "2027-01-15",
        "2027-01-19",
        "2027-01-20",
        "2027-01-21",
        "2027-01-22",
        "2027-01-25",
        "2027-02-01",
        "2027-02-02",
        "2027-02-03",
        "2027-02-04",
        "2027-02-05",
        "2027-02-08",
        "2027-02-09",
        "2027-02-10",
        "2027-02-16",
        "2027-02-17",
        "2027-02-18",
        "2027-02-19",
        "2027-02-22",
        "2027-02-23",
        "2027-02-24",
        "2027-02-25",
        "2027-02-26",
        "2027-03-01",
        "2027-03-02",
        "2027-03-03",
        "2027-03-04",
        "2027-03-05",
        "2027-03-08",
        "2027-03-09",
        "2027-03-10",
        "2027-03-11",
        "2027-03-15",
        "2027-03-16",
        "2027-03-17",
        "2027-03-18",
        "2027-03-19",
        "2027-03-22",
        "2027-03-23",
        "2027-03-24",
        "2027-03-25",
        "2027-03-26",
        "2027-03-29",
        "2027-03-30",
        "2027-03-31",
        "2027-04-01",
        "2027-04-02"
      ],
      "Spring 2027": [
        "2027-04-19",
        "2027-04-20",
        "2027-04-22",
        "2027-04-23",
        "2027-04-26",
        "2027-04-27",
        "2027-04-29",
        "2027-04-30",
        "2027-05-03",
        "2027-05-04",
        "2027-05-06",
        "2027-05-07",
        "2027-05-10",
        "2027-05-11",
        "2027-05-13",
        "2027-05-14",
        "2027-05-17",
        "2027-05-18",
        "2027-05-20",
        "2027-05-21",
        "2027-05-24",
        "2027-05-25",
        "2027-05-27",
        "2027-06-03",
        "2027-06-04"
      ]
    },
    "noSchool": [
      "2026-09-07",
      "2026-10-16",
      "2026-11-11",
      "2026-11-26",
      "2026-11-27",
      "2026-12-21",
      "2026-12-22",
      "2026-12-23",
      "2026-12-24",
      "2026-12-25",
      "2026-12-28",
      "2026-12-29",
      "2026-12-30",
      "2026-12-31",
      "2027-01-01",
      "2027-01-18",
      "2027-02-11",
      "2027-02-12",
      "2027-02-15",
      "2027-03-12",
      "2027-04-12",
      "2027-04-13",
      "2027-04-14",
      "2027-04-15",
      "2027-04-16",
      "2027-05-28",
      "2027-05-31",
      "2027-06-18"
    ],
    "events": [],
    "markers": [
      {
        "date": "2026-08-26",
        "label": "Send email to Principal",
        "season": "Fall 2026",
        "kind": "principal"
      },
      {
        "date": "2026-09-13",
        "label": "Enrollment opens",
        "season": "Fall 2026",
        "kind": "open"
      },
      {
        "date": "2026-09-16",
        "label": "Meet w/ Principal",
        "season": "Fall 2026",
        "kind": "principal"
      },
      {
        "date": "2026-09-18",
        "label": "Facilitron (building request)",
        "season": "Fall 2026",
        "kind": "facilitron"
      },
      {
        "date": "2026-09-23",
        "label": "Enrollment closes",
        "season": "Fall 2026",
        "kind": "close"
      },
      {
        "date": "2026-09-24",
        "label": "Rosters to School",
        "season": "Fall 2026",
        "kind": "rosters"
      },
      {
        "date": "2026-12-14",
        "label": "Enrollment opens",
        "season": "Winter 2027",
        "kind": "open"
      },
      {
        "date": "2026-12-16",
        "label": "Meet w/ Principal",
        "season": "Winter 2027",
        "kind": "principal"
      },
      {
        "date": "2026-12-18",
        "label": "Facilitron (building request)",
        "season": "Winter 2027",
        "kind": "facilitron"
      },
      {
        "date": "2027-01-05",
        "label": "Enrollment closes",
        "season": "Winter 2027",
        "kind": "close"
      },
      {
        "date": "2027-01-07",
        "label": "Rosters to School",
        "season": "Winter 2027",
        "kind": "rosters"
      },
      {
        "date": "2027-03-22",
        "label": "Enrollment opens",
        "season": "Spring 2027",
        "kind": "open"
      },
      {
        "date": "2027-04-06",
        "label": "Enrollment closes",
        "season": "Spring 2027",
        "kind": "close"
      },
      {
        "date": "2027-04-07",
        "label": "Meet w/ Principal",
        "season": "Spring 2027",
        "kind": "principal"
      },
      {
        "date": "2027-04-09",
        "label": "Facilitron (building request)",
        "season": "Spring 2027",
        "kind": "facilitron"
      }
    ],
    "ptsa": [
      {
        "start": "2026-08-27",
        "label": "Colt Corral Welcome Back Event",
        "time": "1:00\u20132:30 PM",
        "type": "family"
      },
      {
        "start": "2026-09-08",
        "label": "PTSA Welcome Back Coffee",
        "time": "9:30 AM",
        "type": "coffee"
      },
      {
        "start": "2026-09-17",
        "label": "Bike Derby & Ice Cream Social",
        "time": "6:30\u20138:00 PM",
        "type": "family"
      },
      {
        "start": "2026-09-22",
        "label": "Picture Day",
        "type": "school"
      },
      {
        "start": "2026-09-24",
        "label": "Art Docent / Volunteer Training Night",
        "time": "6:00\u20137:00 PM",
        "type": "meeting"
      },
      {
        "start": "2026-10-15",
        "label": "Curriculum Night & PTSA Meeting",
        "time": "5:30\u20137:30 PM",
        "type": "family"
      },
      {
        "start": "2026-11-04",
        "label": "PTSA Caregiver Coffee",
        "time": "9:30 AM",
        "type": "coffee"
      },
      {
        "start": "2026-11-12",
        "label": "PTSA General Meeting",
        "time": "6:30\u20137:30 PM",
        "type": "meeting"
      },
      {
        "start": "2026-11-30",
        "end": "2026-12-04",
        "label": "PTSA Book Fair",
        "type": "week"
      },
      {
        "start": "2026-12-03",
        "label": "Book Fair Family Night Potluck",
        "time": "5:30 PM",
        "type": "family"
      },
      {
        "start": "2026-12-10",
        "label": "PTSA Board Meeting",
        "time": "6:00\u20137:30 PM",
        "type": "meeting"
      },
      {
        "start": "2027-01-13",
        "label": "PTSA Caregiver Coffee",
        "time": "9:30 AM",
        "type": "coffee"
      },
      {
        "start": "2027-01-21",
        "label": "PTSA General Meeting",
        "time": "6:30\u20137:30 PM",
        "type": "meeting"
      },
      {
        "start": "2027-02-18",
        "label": "PTSA Board Meeting",
        "time": "6:00\u20137:30 PM",
        "type": "meeting"
      },
      {
        "start": "2027-03-10",
        "label": "PTSA Caregiver Coffee",
        "time": "9:30 AM",
        "type": "coffee"
      },
      {
        "start": "2027-03-18",
        "label": "Math Kangaroo",
        "type": "school"
      },
      {
        "start": "2027-03-18",
        "label": "PTSA General Meeting",
        "time": "6:30\u20137:30 PM",
        "type": "meeting"
      },
      {
        "start": "2027-03-22",
        "end": "2027-03-26",
        "label": "PTSA Dance Week",
        "type": "week"
      },
      {
        "start": "2027-03-26",
        "label": "Horace Mann Dance",
        "time": "6:30\u20138:00 PM",
        "type": "family"
      },
      {
        "start": "2027-04-22",
        "label": "PTSA Board Meeting",
        "time": "6:00\u20137:30 PM",
        "type": "meeting"
      },
      {
        "start": "2027-04-29",
        "label": "PTSA Art Night",
        "time": "6:00\u20138:00 PM",
        "type": "family"
      },
      {
        "start": "2027-05-03",
        "end": "2027-05-07",
        "label": "Staff Appreciation Week",
        "type": "week"
      },
      {
        "start": "2027-05-20",
        "label": "PTSA General Meeting",
        "time": "6:30\u20137:30 PM",
        "type": "meeting"
      },
      {
        "start": "2027-06-03",
        "label": "PTSA Board Meeting",
        "time": "6:00\u20137:30 PM",
        "type": "meeting"
      },
      {
        "start": "2027-06-11",
        "label": "Colt Family Fun Night",
        "time": "6:00\u20138:00 PM",
        "type": "family"
      }
    ],
    "noSchoolLabels": {
      "2026-09-07": "Labor Day",
      "2026-10-16": "LEAP Day",
      "2026-11-11": "Veterans Day",
      "2026-11-26": "Thanksgiving",
      "2026-11-27": "Thanksgiving",
      "2027-01-18": "MLK Jr. Day",
      "2027-02-11": "Mid-Winter Break",
      "2027-02-12": "Mid-Winter Break",
      "2027-02-15": "Presidents Day",
      "2027-03-12": "LEAP Day",
      "2027-05-28": "LEAP Day",
      "2027-05-31": "Memorial Day",
      "2027-06-18": "Juneteenth",
      "2026-12-21": "Winter Break",
      "2026-12-22": "Winter Break",
      "2026-12-23": "Winter Break",
      "2026-12-24": "Winter Break",
      "2026-12-25": "Winter Break",
      "2026-12-28": "Winter Break",
      "2026-12-29": "Winter Break",
      "2026-12-30": "Winter Break",
      "2026-12-31": "Winter Break",
      "2027-01-01": "Winter Break",
      "2027-04-12": "Spring Break",
      "2027-04-13": "Spring Break",
      "2027-04-14": "Spring Break",
      "2027-04-15": "Spring Break",
      "2027-04-16": "Spring Break"
    },
    "halfDays": {
      "2026-08-31": "Half-day elementary conferences",
      "2026-09-01": "Half-day elementary conferences",
      "2026-09-02": "Half-day elementary conferences",
      "2026-11-25": "Half day (before Thanksgiving)",
      "2027-01-26": "Half-day elementary conferences",
      "2027-01-28": "Half-day elementary conferences",
      "2027-01-29": "Half-day elementary conferences",
      "2027-06-16": "Half day (last day of school)"
    },
    "makeup": {
      "Fall 2026": [
        "2026-12-14",
        "2026-12-15",
        "2026-12-17",
        "2026-12-18"
      ]
    }
  }
};
