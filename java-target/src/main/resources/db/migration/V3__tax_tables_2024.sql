-- BR-PAY-012/013/014: tax brackets and state rates were hard-coded in PKG_PAYROLL; they now live in TAX_BRACKETS by year.
-- Federal rows have STATE_CODE NULL; state rows are flat rates (BRACKET_MIN 0, no max) keyed by STATE_CODE.
INSERT INTO hrms.tax_brackets (bracket_id, tax_year, filing_status, bracket_min, bracket_max, tax_rate, base_tax, state_code, active_flag, created_by)
SELECT nextval('hrms.seq_tax_bracket'), 2024, b.filing_status, b.bracket_min, b.bracket_max, b.tax_rate, b.base_tax, b.state_code, 'Y', 'FLYWAY'
FROM (VALUES
    ('SINGLE', 0, 11600, 0.10, 0, NULL), ('SINGLE', 11600, 47150, 0.12, 1160, NULL),
    ('SINGLE', 47150, 100525, 0.22, 5426, NULL), ('SINGLE', 100525, 191950, 0.24, 17168.50, NULL),
    ('SINGLE', 191950, 243725, 0.32, 39110.50, NULL), ('SINGLE', 243725, 609350, 0.35, 55678.50, NULL),
    ('SINGLE', 609350, NULL, 0.37, 183647.25, NULL),
    ('MARRIED_SEPARATE', 0, 11600, 0.10, 0, NULL), ('MARRIED_SEPARATE', 11600, 47150, 0.12, 1160, NULL),
    ('MARRIED_SEPARATE', 47150, 100525, 0.22, 5426, NULL), ('MARRIED_SEPARATE', 100525, 191950, 0.24, 17168.50, NULL),
    ('MARRIED_SEPARATE', 191950, 243725, 0.32, 39110.50, NULL), ('MARRIED_SEPARATE', 243725, 609350, 0.35, 55678.50, NULL),
    ('MARRIED_SEPARATE', 609350, NULL, 0.37, 183647.25, NULL),
    ('MARRIED_JOINT', 0, 23200, 0.10, 0, NULL), ('MARRIED_JOINT', 23200, 94300, 0.12, 2320, NULL),
    ('MARRIED_JOINT', 94300, 201050, 0.22, 10852, NULL), ('MARRIED_JOINT', 201050, 383900, 0.24, 34337, NULL),
    ('MARRIED_JOINT', 383900, 487450, 0.32, 78221, NULL), ('MARRIED_JOINT', 487450, 731200, 0.35, 111357, NULL),
    ('MARRIED_JOINT', 731200, NULL, 0.37, 196669.50, NULL),
    -- Not in the legacy code (it taxed HEAD_OF_HOUSEHOLD at 0): 2024 IRS head-of-household table.
    ('HEAD_OF_HOUSEHOLD', 0, 16550, 0.10, 0, NULL), ('HEAD_OF_HOUSEHOLD', 16550, 63100, 0.12, 1655, NULL),
    ('HEAD_OF_HOUSEHOLD', 63100, 100500, 0.22, 7241, NULL), ('HEAD_OF_HOUSEHOLD', 100500, 191950, 0.24, 15469, NULL),
    ('HEAD_OF_HOUSEHOLD', 191950, 243700, 0.32, 37417, NULL), ('HEAD_OF_HOUSEHOLD', 243700, 609350, 0.35, 53977, NULL),
    ('HEAD_OF_HOUSEHOLD', 609350, NULL, 0.37, 181954.50, NULL),
    ('SINGLE', 0, NULL, 0.0725, 0, 'CA'), ('SINGLE', 0, NULL, 0.0685, 0, 'NY'), ('SINGLE', 0, NULL, 0, 0, 'TX'),
    ('SINGLE', 0, NULL, 0, 0, 'FL'), ('SINGLE', 0, NULL, 0, 0, 'WA'), ('SINGLE', 0, NULL, 0.0495, 0, 'IL'),
    ('SINGLE', 0, NULL, 0.0307, 0, 'PA'), ('SINGLE', 0, NULL, 0.04, 0, 'OH'), ('SINGLE', 0, NULL, 0.0637, 0, 'NJ'),
    ('SINGLE', 0, NULL, 0.05, 0, 'MA')
) AS b(filing_status, bracket_min, bracket_max, tax_rate, base_tax, state_code);
