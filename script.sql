-- =============================================================================
-- ORACLE INDEX LAB // 100,000,000-ROW PERSON DATASET (Socratica Model)
-- Schema: PERSON (PERSON_ID, FIRST_NAME, LAST_NAME, AGE)
-- Run step by step (or import script.sql into the SQL Lab editor)
-- =============================================================================

-- STEP 1: Inspect the fixed 100M-row table & browse 20 rows per page
DESC person;
SELECT * FROM person;

-- STEP 2: Baseline WRITE speed BEFORE any indexes exist (0 B+ Trees)
-- Writes only 1 sparse delta node -> finishes in milliseconds
UPDATE person SET age = 42 WHERE person_id = 5000001;
DELETE FROM person WHERE person_id = 5000002;

-- STEP 3: Unindexed SELECT -> Full Table Scan (slow across 100,000,000 rows)
SELECT * FROM person WHERE first_name = 'Rohan';

-- STEP 4: Create the first B+ Tree index (unlocks the B+ Tree panel)
CREATE INDEX person_first_name_idx ON person (first_name);
SELECT * FROM user_indexes;

-- STEP 5: Re-run the exact same SELECT -> Instant Index Range Scan!
-- SELECT is the only operation that gets faster
SELECT * FROM person WHERE first_name = 'Rohan';

-- STEP 6: Notice UPDATE & DELETE become SLOWER than Step 2 after indexing!
-- Every write must update the row delta AND rebalance active B+ Tree keys
UPDATE person SET first_name = 'Priya' WHERE person_id = 5000010;
DELETE FROM person WHERE person_id = 5000011;

-- STEP 7: Add a 2nd index (AGE) for range queries & heavier write cost
CREATE INDEX person_age_idx ON person (age);
SELECT * FROM person WHERE age BETWEEN 25 AND 27;

-- Even slower write now that TWO B+ Trees must be maintained:
UPDATE person SET age = 26 WHERE person_id = 5000015;

-- STEP 8: Multi-index precedence (1st created B+ Tree is checked first!)
-- Both person_first_name_idx (#1) and person_age_idx (#2) match:
-- #1 is checked FIRST by creation precedence
SELECT * FROM person WHERE first_name = 'Rohan' AND age = 30;

-- Filtering on LAST_NAME checks #1 (miss) -> #2 (miss) -> falls back to Full Scan
SELECT * FROM person WHERE last_name = 'Sharma';

-- STEP 9: Composite index, verify dictionary indexes, & DROP INDEX cleanup
CREATE INDEX person_first_name_last_name_idx ON person (first_name, last_name);
SELECT * FROM user_indexes;
SHOW INDEXES FROM person;
SELECT * FROM person WHERE first_name = 'Rohan' AND last_name = 'Sharma';

DROP INDEX person_age_idx;
UPDATE person SET age = 28 WHERE person_id = 5000020;
