// Generated from ts-plsql-oracle-forms-legacy-codebase/data/seed (01_reference_data.sql, 02_employee_data.sql).
import type { Department, Employee, JobGrade, JobTitle, LeaveType, Location, SalaryRecord } from '../types'

export const locations: Location[] = [
  {
    "code": "HQ",
    "name": "Corporate Headquarters",
    "state": "NY"
  },
  {
    "code": "CHI",
    "name": "Chicago Regional Office",
    "state": "IL"
  },
  {
    "code": "SF",
    "name": "San Francisco Branch",
    "state": "CA"
  }
]

export const jobGrades: JobGrade[] = [
  {
    "gradeId": 1,
    "name": "Entry Level",
    "minSalary": 35000,
    "maxSalary": 55000
  },
  {
    "gradeId": 2,
    "name": "Junior",
    "minSalary": 45000,
    "maxSalary": 70000
  },
  {
    "gradeId": 3,
    "name": "Mid-Level",
    "minSalary": 60000,
    "maxSalary": 90000
  },
  {
    "gradeId": 4,
    "name": "Senior",
    "minSalary": 80000,
    "maxSalary": 120000
  },
  {
    "gradeId": 5,
    "name": "Lead",
    "minSalary": 95000,
    "maxSalary": 145000
  },
  {
    "gradeId": 6,
    "name": "Manager",
    "minSalary": 110000,
    "maxSalary": 170000
  },
  {
    "gradeId": 7,
    "name": "Senior Manager",
    "minSalary": 130000,
    "maxSalary": 200000
  },
  {
    "gradeId": 8,
    "name": "Director",
    "minSalary": 160000,
    "maxSalary": 250000
  },
  {
    "gradeId": 9,
    "name": "VP",
    "minSalary": 200000,
    "maxSalary": 350000
  },
  {
    "gradeId": 10,
    "name": "C-Suite",
    "minSalary": 300000,
    "maxSalary": 600000
  }
]

export const departments: Department[] = [
  {
    "deptId": 1,
    "code": "EXEC",
    "name": "Executive Office",
    "locationCode": "HQ",
    "active": true
  },
  {
    "deptId": 10,
    "code": "HR",
    "name": "Human Resources",
    "locationCode": "HQ",
    "active": true
  },
  {
    "deptId": 20,
    "code": "FIN",
    "name": "Finance & Accounting",
    "locationCode": "HQ",
    "active": true
  },
  {
    "deptId": 30,
    "code": "IT",
    "name": "Information Technology",
    "locationCode": "CHI",
    "active": true
  },
  {
    "deptId": 31,
    "code": "ITDEV",
    "name": "IT - Development",
    "locationCode": "CHI",
    "active": true
  },
  {
    "deptId": 32,
    "code": "ITOPS",
    "name": "IT - Operations",
    "locationCode": "CHI",
    "active": true
  },
  {
    "deptId": 40,
    "code": "SALES",
    "name": "Sales",
    "locationCode": "SF",
    "active": true
  },
  {
    "deptId": 50,
    "code": "MKT",
    "name": "Marketing",
    "locationCode": "SF",
    "active": true
  },
  {
    "deptId": 60,
    "code": "OPS",
    "name": "Operations",
    "locationCode": "CHI",
    "active": true
  },
  {
    "deptId": 70,
    "code": "LEGAL",
    "name": "Legal & Compliance",
    "locationCode": "HQ",
    "active": true
  }
]

export const jobTitles: JobTitle[] = [
  {
    "jobId": 1,
    "code": "CEO",
    "title": "Chief Executive Officer",
    "gradeId": 10,
    "active": true
  },
  {
    "jobId": 2,
    "code": "CFO",
    "title": "Chief Financial Officer",
    "gradeId": 10,
    "active": true
  },
  {
    "jobId": 3,
    "code": "CIO",
    "title": "Chief Information Officer",
    "gradeId": 10,
    "active": true
  },
  {
    "jobId": 10,
    "code": "VP-HR",
    "title": "VP of Human Resources",
    "gradeId": 9,
    "active": true
  },
  {
    "jobId": 11,
    "code": "VP-FIN",
    "title": "VP of Finance",
    "gradeId": 9,
    "active": true
  },
  {
    "jobId": 12,
    "code": "VP-SALES",
    "title": "VP of Sales",
    "gradeId": 9,
    "active": true
  },
  {
    "jobId": 20,
    "code": "DIR-IT",
    "title": "Director of IT",
    "gradeId": 8,
    "active": true
  },
  {
    "jobId": 21,
    "code": "DIR-HR",
    "title": "Director of HR",
    "gradeId": 8,
    "active": true
  },
  {
    "jobId": 30,
    "code": "MGR-DEV",
    "title": "Development Manager",
    "gradeId": 6,
    "active": true
  },
  {
    "jobId": 31,
    "code": "MGR-OPS",
    "title": "Operations Manager",
    "gradeId": 6,
    "active": true
  },
  {
    "jobId": 32,
    "code": "MGR-PAY",
    "title": "Payroll Manager",
    "gradeId": 6,
    "active": true
  },
  {
    "jobId": 33,
    "code": "MGR-SALES",
    "title": "Sales Manager",
    "gradeId": 6,
    "active": true
  },
  {
    "jobId": 40,
    "code": "SR-DEV",
    "title": "Senior Developer",
    "gradeId": 4,
    "active": true
  },
  {
    "jobId": 41,
    "code": "SR-DBA",
    "title": "Senior DBA",
    "gradeId": 4,
    "active": true
  },
  {
    "jobId": 42,
    "code": "SR-ACCT",
    "title": "Senior Accountant",
    "gradeId": 4,
    "active": true
  },
  {
    "jobId": 43,
    "code": "SR-SALES",
    "title": "Senior Sales Rep",
    "gradeId": 4,
    "active": true
  },
  {
    "jobId": 50,
    "code": "DEV",
    "title": "Software Developer",
    "gradeId": 3,
    "active": true
  },
  {
    "jobId": 51,
    "code": "QA",
    "title": "QA Analyst",
    "gradeId": 3,
    "active": true
  },
  {
    "jobId": 52,
    "code": "ACCT",
    "title": "Accountant",
    "gradeId": 3,
    "active": true
  },
  {
    "jobId": 53,
    "code": "HR-SPEC",
    "title": "HR Specialist",
    "gradeId": 3,
    "active": true
  },
  {
    "jobId": 54,
    "code": "SALES-REP",
    "title": "Sales Representative",
    "gradeId": 3,
    "active": true
  },
  {
    "jobId": 60,
    "code": "JR-DEV",
    "title": "Junior Developer",
    "gradeId": 2,
    "active": true
  },
  {
    "jobId": 61,
    "code": "HR-ASST",
    "title": "HR Assistant",
    "gradeId": 2,
    "active": true
  },
  {
    "jobId": 62,
    "code": "ACCT-CLK",
    "title": "Accounting Clerk",
    "gradeId": 2,
    "active": true
  },
  {
    "jobId": 70,
    "code": "INTERN",
    "title": "Intern",
    "gradeId": 1,
    "active": true
  },
  {
    "jobId": 71,
    "code": "RECEPT",
    "title": "Receptionist",
    "gradeId": 1,
    "active": true
  }
]

export const leaveTypes: LeaveType[] = [
  {
    "leaveTypeId": 1,
    "code": "PTO",
    "name": "Paid Time Off",
    "accrues": true,
    "accrualRate": 1.25,
    "maxBalance": 20,
    "requiresApproval": true,
    "minTenureDays": 0
  },
  {
    "leaveTypeId": 2,
    "code": "SICK",
    "name": "Sick Leave",
    "accrues": true,
    "accrualRate": 0.833,
    "maxBalance": 10,
    "requiresApproval": true,
    "minTenureDays": 0
  },
  {
    "leaveTypeId": 3,
    "code": "COMP",
    "name": "Compensatory Time",
    "accrues": false,
    "accrualRate": null,
    "maxBalance": null,
    "requiresApproval": true,
    "minTenureDays": 90
  },
  {
    "leaveTypeId": 4,
    "code": "FMLA",
    "name": "Family Medical Leave",
    "accrues": false,
    "accrualRate": null,
    "maxBalance": null,
    "requiresApproval": true,
    "minTenureDays": 365
  },
  {
    "leaveTypeId": 5,
    "code": "JURY",
    "name": "Jury Duty",
    "accrues": false,
    "accrualRate": null,
    "maxBalance": null,
    "requiresApproval": false,
    "minTenureDays": 0
  },
  {
    "leaveTypeId": 6,
    "code": "BEREAVE",
    "name": "Bereavement",
    "accrues": false,
    "accrualRate": null,
    "maxBalance": null,
    "requiresApproval": false,
    "minTenureDays": 0
  }
]

export const employees: Employee[] = [
  {
    "empId": 1,
    "empNumber": "EMP-000001",
    "firstName": "JAMES",
    "lastName": "RICHARDSON",
    "email": "james.richardson@company.com",
    "phoneWork": "212-555-1001",
    "hireDate": "2010-03-15",
    "deptId": 1,
    "jobId": 1,
    "managerEmpId": null,
    "locationCode": "HQ",
    "employmentType": "FULL_TIME",
    "employmentStatus": "ACTIVE",
    "gender": "M",
    "dateOfBirth": "1968-07-22",
    "maritalStatus": "MARRIED"
  },
  {
    "empId": 2,
    "empNumber": "EMP-000002",
    "firstName": "SARAH",
    "lastName": "CHEN",
    "email": "sarah.chen@company.com",
    "phoneWork": "212-555-1002",
    "hireDate": "2012-06-01",
    "deptId": 20,
    "jobId": 2,
    "managerEmpId": 1,
    "locationCode": "HQ",
    "employmentType": "FULL_TIME",
    "employmentStatus": "ACTIVE",
    "gender": "F",
    "dateOfBirth": "1975-11-03",
    "maritalStatus": "MARRIED"
  },
  {
    "empId": 3,
    "empNumber": "EMP-000003",
    "firstName": "MICHAEL",
    "lastName": "OCONNOR",
    "email": "michael.oconnor@company.com",
    "phoneWork": "312-555-2001",
    "hireDate": "2011-09-12",
    "deptId": 30,
    "jobId": 3,
    "managerEmpId": 1,
    "locationCode": "CHI",
    "employmentType": "FULL_TIME",
    "employmentStatus": "ACTIVE",
    "gender": "M",
    "dateOfBirth": "1972-03-18",
    "maritalStatus": "DIVORCED"
  },
  {
    "empId": 10,
    "empNumber": "EMP-000010",
    "firstName": "PATRICIA",
    "lastName": "WILLIAMS",
    "email": "patricia.williams@company.com",
    "phoneWork": "212-555-1101",
    "hireDate": "2013-02-18",
    "deptId": 10,
    "jobId": 10,
    "managerEmpId": 1,
    "locationCode": "HQ",
    "employmentType": "FULL_TIME",
    "employmentStatus": "ACTIVE",
    "gender": "F",
    "dateOfBirth": "1978-09-14",
    "maritalStatus": "SINGLE"
  },
  {
    "empId": 11,
    "empNumber": "EMP-000011",
    "firstName": "DAVID",
    "lastName": "MARTINEZ",
    "email": "david.martinez@company.com",
    "phoneWork": "212-555-1102",
    "hireDate": "2016-08-22",
    "deptId": 10,
    "jobId": 53,
    "managerEmpId": 10,
    "locationCode": "HQ",
    "employmentType": "FULL_TIME",
    "employmentStatus": "ACTIVE",
    "gender": "M",
    "dateOfBirth": "1985-04-30",
    "maritalStatus": "MARRIED"
  },
  {
    "empId": 12,
    "empNumber": "EMP-000012",
    "firstName": "EMILY",
    "lastName": "JOHNSON",
    "email": "emily.johnson@company.com",
    "phoneWork": "212-555-1103",
    "hireDate": "2019-01-07",
    "deptId": 10,
    "jobId": 61,
    "managerEmpId": 10,
    "locationCode": "HQ",
    "employmentType": "FULL_TIME",
    "employmentStatus": "ACTIVE",
    "gender": "F",
    "dateOfBirth": "1994-12-08",
    "maritalStatus": "SINGLE"
  },
  {
    "empId": 20,
    "empNumber": "EMP-000020",
    "firstName": "ROBERT",
    "lastName": "KUMAR",
    "email": "robert.kumar@company.com",
    "phoneWork": "212-555-1201",
    "hireDate": "2014-05-12",
    "deptId": 20,
    "jobId": 11,
    "managerEmpId": 2,
    "locationCode": "HQ",
    "employmentType": "FULL_TIME",
    "employmentStatus": "ACTIVE",
    "gender": "M",
    "dateOfBirth": "1980-01-25",
    "maritalStatus": "MARRIED"
  },
  {
    "empId": 21,
    "empNumber": "EMP-000021",
    "firstName": "JENNIFER",
    "lastName": "PARK",
    "email": "jennifer.park@company.com",
    "phoneWork": "212-555-1202",
    "hireDate": "2017-03-20",
    "deptId": 20,
    "jobId": 32,
    "managerEmpId": 20,
    "locationCode": "HQ",
    "employmentType": "FULL_TIME",
    "employmentStatus": "ACTIVE",
    "gender": "F",
    "dateOfBirth": "1983-06-17",
    "maritalStatus": "MARRIED"
  },
  {
    "empId": 22,
    "empNumber": "EMP-000022",
    "firstName": "THOMAS",
    "lastName": "BAKER",
    "email": "thomas.baker@company.com",
    "phoneWork": "212-555-1203",
    "hireDate": "2018-09-10",
    "deptId": 20,
    "jobId": 42,
    "managerEmpId": 21,
    "locationCode": "HQ",
    "employmentType": "FULL_TIME",
    "employmentStatus": "ACTIVE",
    "gender": "M",
    "dateOfBirth": "1987-02-14",
    "maritalStatus": "SINGLE"
  },
  {
    "empId": 23,
    "empNumber": "EMP-000023",
    "firstName": "LISA",
    "lastName": "WONG",
    "email": "lisa.wong@company.com",
    "phoneWork": "212-555-1204",
    "hireDate": "2020-11-02",
    "deptId": 20,
    "jobId": 52,
    "managerEmpId": 21,
    "locationCode": "HQ",
    "employmentType": "FULL_TIME",
    "employmentStatus": "ACTIVE",
    "gender": "F",
    "dateOfBirth": "1992-08-21",
    "maritalStatus": "SINGLE"
  },
  {
    "empId": 24,
    "empNumber": "EMP-000024",
    "firstName": "ANDREW",
    "lastName": "PATEL",
    "email": "andrew.patel@company.com",
    "phoneWork": "212-555-1205",
    "hireDate": "2022-06-15",
    "deptId": 20,
    "jobId": 62,
    "managerEmpId": 21,
    "locationCode": "HQ",
    "employmentType": "FULL_TIME",
    "employmentStatus": "ACTIVE",
    "gender": "M",
    "dateOfBirth": "1997-10-30",
    "maritalStatus": "SINGLE"
  },
  {
    "empId": 30,
    "empNumber": "EMP-000030",
    "firstName": "RACHEL",
    "lastName": "THOMPSON",
    "email": "rachel.thompson@company.com",
    "phoneWork": "312-555-2101",
    "hireDate": "2015-01-05",
    "deptId": 30,
    "jobId": 20,
    "managerEmpId": 3,
    "locationCode": "CHI",
    "employmentType": "FULL_TIME",
    "employmentStatus": "ACTIVE",
    "gender": "F",
    "dateOfBirth": "1979-05-12",
    "maritalStatus": "MARRIED"
  },
  {
    "empId": 31,
    "empNumber": "EMP-000031",
    "firstName": "KEVIN",
    "lastName": "GARCIA",
    "email": "kevin.garcia@company.com",
    "phoneWork": "312-555-2102",
    "hireDate": "2016-04-18",
    "deptId": 31,
    "jobId": 30,
    "managerEmpId": 30,
    "locationCode": "CHI",
    "employmentType": "FULL_TIME",
    "employmentStatus": "ACTIVE",
    "gender": "M",
    "dateOfBirth": "1984-11-07",
    "maritalStatus": "MARRIED"
  },
  {
    "empId": 32,
    "empNumber": "EMP-000032",
    "firstName": "MARIA",
    "lastName": "RODRIGUEZ",
    "email": "maria.rodriguez@company.com",
    "phoneWork": "312-555-2103",
    "hireDate": "2017-07-24",
    "deptId": 31,
    "jobId": 40,
    "managerEmpId": 31,
    "locationCode": "CHI",
    "employmentType": "FULL_TIME",
    "employmentStatus": "ACTIVE",
    "gender": "F",
    "dateOfBirth": "1986-03-29",
    "maritalStatus": "SINGLE"
  },
  {
    "empId": 33,
    "empNumber": "EMP-000033",
    "firstName": "DANIEL",
    "lastName": "LEE",
    "email": "daniel.lee@company.com",
    "phoneWork": "312-555-2104",
    "hireDate": "2018-02-12",
    "deptId": 31,
    "jobId": 41,
    "managerEmpId": 31,
    "locationCode": "CHI",
    "employmentType": "FULL_TIME",
    "employmentStatus": "ACTIVE",
    "gender": "M",
    "dateOfBirth": "1982-09-05",
    "maritalStatus": "MARRIED"
  },
  {
    "empId": 34,
    "empNumber": "EMP-000034",
    "firstName": "JESSICA",
    "lastName": "NGUYEN",
    "email": "jessica.nguyen@company.com",
    "phoneWork": "312-555-2105",
    "hireDate": "2019-05-06",
    "deptId": 31,
    "jobId": 50,
    "managerEmpId": 31,
    "locationCode": "CHI",
    "employmentType": "FULL_TIME",
    "employmentStatus": "ACTIVE",
    "gender": "F",
    "dateOfBirth": "1991-07-15",
    "maritalStatus": "SINGLE"
  },
  {
    "empId": 35,
    "empNumber": "EMP-000035",
    "firstName": "CHRIS",
    "lastName": "ANDERSON",
    "email": "chris.anderson@company.com",
    "phoneWork": "312-555-2106",
    "hireDate": "2020-08-17",
    "deptId": 31,
    "jobId": 50,
    "managerEmpId": 31,
    "locationCode": "CHI",
    "employmentType": "FULL_TIME",
    "employmentStatus": "ACTIVE",
    "gender": "M",
    "dateOfBirth": "1993-01-22",
    "maritalStatus": "SINGLE"
  },
  {
    "empId": 36,
    "empNumber": "EMP-000036",
    "firstName": "PRIYA",
    "lastName": "SHARMA",
    "email": "priya.sharma@company.com",
    "phoneWork": "312-555-2107",
    "hireDate": "2021-03-22",
    "deptId": 31,
    "jobId": 51,
    "managerEmpId": 31,
    "locationCode": "CHI",
    "employmentType": "FULL_TIME",
    "employmentStatus": "ACTIVE",
    "gender": "F",
    "dateOfBirth": "1995-06-10",
    "maritalStatus": "SINGLE"
  },
  {
    "empId": 37,
    "empNumber": "EMP-000037",
    "firstName": "ALEX",
    "lastName": "TAYLOR",
    "email": "alex.taylor@company.com",
    "phoneWork": "312-555-2108",
    "hireDate": "2022-01-10",
    "deptId": 31,
    "jobId": 60,
    "managerEmpId": 31,
    "locationCode": "CHI",
    "employmentType": "FULL_TIME",
    "employmentStatus": "ACTIVE",
    "gender": "M",
    "dateOfBirth": "1998-04-18",
    "maritalStatus": "SINGLE"
  },
  {
    "empId": 40,
    "empNumber": "EMP-000040",
    "firstName": "MARK",
    "lastName": "DAVIS",
    "email": "mark.davis@company.com",
    "phoneWork": "415-555-3101",
    "hireDate": "2014-11-03",
    "deptId": 40,
    "jobId": 12,
    "managerEmpId": 1,
    "locationCode": "SF",
    "employmentType": "FULL_TIME",
    "employmentStatus": "ACTIVE",
    "gender": "M",
    "dateOfBirth": "1977-08-09",
    "maritalStatus": "MARRIED"
  },
  {
    "empId": 41,
    "empNumber": "EMP-000041",
    "firstName": "ASHLEY",
    "lastName": "BROWN",
    "email": "ashley.brown@company.com",
    "phoneWork": "415-555-3102",
    "hireDate": "2017-06-19",
    "deptId": 40,
    "jobId": 33,
    "managerEmpId": 40,
    "locationCode": "SF",
    "employmentType": "FULL_TIME",
    "employmentStatus": "ACTIVE",
    "gender": "F",
    "dateOfBirth": "1985-02-28",
    "maritalStatus": "SINGLE"
  },
  {
    "empId": 42,
    "empNumber": "EMP-000042",
    "firstName": "JASON",
    "lastName": "WILSON",
    "email": "jason.wilson@company.com",
    "phoneWork": "415-555-3103",
    "hireDate": "2019-09-16",
    "deptId": 40,
    "jobId": 43,
    "managerEmpId": 41,
    "locationCode": "SF",
    "employmentType": "FULL_TIME",
    "employmentStatus": "ACTIVE",
    "gender": "M",
    "dateOfBirth": "1989-12-01",
    "maritalStatus": "MARRIED"
  },
  {
    "empId": 43,
    "empNumber": "EMP-000043",
    "firstName": "SAMANTHA",
    "lastName": "MOORE",
    "email": "samantha.moore@company.com",
    "phoneWork": "415-555-3104",
    "hireDate": "2021-02-08",
    "deptId": 40,
    "jobId": 54,
    "managerEmpId": 41,
    "locationCode": "SF",
    "employmentType": "FULL_TIME",
    "employmentStatus": "ACTIVE",
    "gender": "F",
    "dateOfBirth": "1993-10-25",
    "maritalStatus": "SINGLE"
  },
  {
    "empId": 99,
    "empNumber": "EMP-000099",
    "firstName": "BRIAN",
    "lastName": "FOSTER",
    "email": "brian.foster@company.com",
    "phoneWork": "312-555-2199",
    "hireDate": "2018-04-02",
    "deptId": 31,
    "jobId": 50,
    "managerEmpId": 31,
    "locationCode": "CHI",
    "employmentType": "FULL_TIME",
    "employmentStatus": "TERMINATED",
    "gender": "M",
    "dateOfBirth": "1990-05-14",
    "maritalStatus": "SINGLE"
  }
]

export const salaryRecords: SalaryRecord[] = [
  {
    "salaryId": 1,
    "empId": 1,
    "effectiveDate": "2023-01-01",
    "endDate": null,
    "baseSalary": 450000,
    "changeReason": "Annual review",
    "changePct": null
  },
  {
    "salaryId": 2,
    "empId": 2,
    "effectiveDate": "2023-01-01",
    "endDate": null,
    "baseSalary": 380000,
    "changeReason": "Annual review",
    "changePct": null
  },
  {
    "salaryId": 3,
    "empId": 3,
    "effectiveDate": "2023-01-01",
    "endDate": null,
    "baseSalary": 370000,
    "changeReason": "Annual review",
    "changePct": null
  },
  {
    "salaryId": 10,
    "empId": 10,
    "effectiveDate": "2023-07-01",
    "endDate": null,
    "baseSalary": 240000,
    "changeReason": "Promotion",
    "changePct": null
  },
  {
    "salaryId": 11,
    "empId": 11,
    "effectiveDate": "2023-01-01",
    "endDate": null,
    "baseSalary": 78000,
    "changeReason": "Annual review",
    "changePct": null
  },
  {
    "salaryId": 12,
    "empId": 12,
    "effectiveDate": "2023-01-01",
    "endDate": null,
    "baseSalary": 52000,
    "changeReason": "Annual review",
    "changePct": null
  },
  {
    "salaryId": 20,
    "empId": 20,
    "effectiveDate": "2023-01-01",
    "endDate": null,
    "baseSalary": 260000,
    "changeReason": "Annual review",
    "changePct": null
  },
  {
    "salaryId": 21,
    "empId": 21,
    "effectiveDate": "2023-01-01",
    "endDate": null,
    "baseSalary": 135000,
    "changeReason": "Annual review",
    "changePct": null
  },
  {
    "salaryId": 22,
    "empId": 22,
    "effectiveDate": "2023-01-01",
    "endDate": null,
    "baseSalary": 95000,
    "changeReason": "Annual review",
    "changePct": null
  },
  {
    "salaryId": 23,
    "empId": 23,
    "effectiveDate": "2023-01-01",
    "endDate": null,
    "baseSalary": 72000,
    "changeReason": "Annual review",
    "changePct": null
  },
  {
    "salaryId": 24,
    "empId": 24,
    "effectiveDate": "2022-06-15",
    "endDate": null,
    "baseSalary": 48000,
    "changeReason": "New hire",
    "changePct": null
  },
  {
    "salaryId": 30,
    "empId": 30,
    "effectiveDate": "2023-01-01",
    "endDate": null,
    "baseSalary": 195000,
    "changeReason": "Annual review",
    "changePct": null
  },
  {
    "salaryId": 31,
    "empId": 31,
    "effectiveDate": "2023-01-01",
    "endDate": null,
    "baseSalary": 145000,
    "changeReason": "Annual review",
    "changePct": null
  },
  {
    "salaryId": 32,
    "empId": 32,
    "effectiveDate": "2023-01-01",
    "endDate": null,
    "baseSalary": 115000,
    "changeReason": "Annual review",
    "changePct": null
  },
  {
    "salaryId": 33,
    "empId": 33,
    "effectiveDate": "2023-01-01",
    "endDate": null,
    "baseSalary": 110000,
    "changeReason": "Annual review",
    "changePct": null
  },
  {
    "salaryId": 34,
    "empId": 34,
    "effectiveDate": "2023-01-01",
    "endDate": null,
    "baseSalary": 82000,
    "changeReason": "Annual review",
    "changePct": null
  },
  {
    "salaryId": 35,
    "empId": 35,
    "effectiveDate": "2023-01-01",
    "endDate": null,
    "baseSalary": 78000,
    "changeReason": "Annual review",
    "changePct": null
  },
  {
    "salaryId": 36,
    "empId": 36,
    "effectiveDate": "2023-01-01",
    "endDate": null,
    "baseSalary": 70000,
    "changeReason": "Annual review",
    "changePct": null
  },
  {
    "salaryId": 37,
    "empId": 37,
    "effectiveDate": "2022-01-10",
    "endDate": null,
    "baseSalary": 55000,
    "changeReason": "New hire",
    "changePct": null
  },
  {
    "salaryId": 40,
    "empId": 40,
    "effectiveDate": "2023-01-01",
    "endDate": null,
    "baseSalary": 280000,
    "changeReason": "Annual review",
    "changePct": null
  },
  {
    "salaryId": 41,
    "empId": 41,
    "effectiveDate": "2023-01-01",
    "endDate": null,
    "baseSalary": 130000,
    "changeReason": "Annual review",
    "changePct": null
  },
  {
    "salaryId": 42,
    "empId": 42,
    "effectiveDate": "2023-01-01",
    "endDate": null,
    "baseSalary": 105000,
    "changeReason": "Annual review",
    "changePct": null
  },
  {
    "salaryId": 43,
    "empId": 43,
    "effectiveDate": "2023-01-01",
    "endDate": null,
    "baseSalary": 65000,
    "changeReason": "Annual review",
    "changePct": null
  }
]

