-- Verification script for platform evolution migration
-- Run with: docker exec workflow-postgres psql -U admin -d workflow_platform -f /path/to/verify-migration.sql

\echo '=== Platform Evolution Migration Verification ==='
\echo ''

\echo '1. Checking new tables exist...'
SELECT 
    tablename,
    CASE 
        WHEN tablename IN ('Schema', 'ReviewTask', 'Template', 'Connector', 'AgentVersion') 
        THEN '✓ Present'
        ELSE '✗ Missing'
    END as status
FROM pg_tables 
WHERE schemaname = 'public' 
    AND tablename IN ('Schema', 'ReviewTask', 'Template', 'Connector', 'AgentVersion')
ORDER BY tablename;

\echo ''
\echo '2. Checking new columns in Agent table...'
SELECT 
    column_name,
    data_type,
    column_default,
    is_nullable
FROM information_schema.columns 
WHERE table_name = 'Agent' 
    AND column_name IN ('type', 'businessCategory', 'tags', 'rulesConfig', 'executionCount', 'successRate', 'avgProcessingTime')
ORDER BY column_name;

\echo ''
\echo '3. Checking new columns in Workflow table...'
SELECT 
    column_name,
    data_type,
    column_default,
    is_nullable
FROM information_schema.columns 
WHERE table_name = 'Workflow' 
    AND column_name IN ('schemaId', 'sourceConnectorId', 'destConnectorId', 'workflowType')
ORDER BY column_name;

\echo ''
\echo '4. Checking new columns in Execution table...'
SELECT 
    column_name,
    data_type,
    column_default,
    is_nullable
FROM information_schema.columns 
WHERE table_name = 'Execution' 
    AND column_name IN ('confidenceScores', 'validationResult', 'requiresReview')
ORDER BY column_name;

\echo ''
\echo '5. Checking foreign key constraints...'
SELECT 
    tc.table_name,
    kcu.column_name,
    ccu.table_name AS foreign_table_name,
    ccu.column_name AS foreign_column_name
FROM information_schema.table_constraints AS tc
JOIN information_schema.key_column_usage AS kcu 
    ON tc.constraint_name = kcu.constraint_name
JOIN information_schema.constraint_column_usage AS ccu 
    ON ccu.constraint_name = tc.constraint_name
WHERE tc.constraint_type = 'FOREIGN KEY' 
    AND tc.table_name IN ('Schema', 'ReviewTask', 'Template', 'Connector', 'AgentVersion', 'Workflow')
    AND kcu.column_name IN ('schemaId', 'workspaceId', 'executionId', 'workflowId', 'credentialId', 'agentId')
ORDER BY tc.table_name, kcu.column_name;

\echo ''
\echo '6. Checking indexes...'
SELECT 
    tablename,
    indexname,
    indexdef
FROM pg_indexes 
WHERE schemaname = 'public' 
    AND tablename IN ('Schema', 'ReviewTask', 'Template', 'Connector', 'AgentVersion', 'Workflow')
    AND indexname NOT LIKE '%pkey'
ORDER BY tablename, indexname;

\echo ''
\echo '=== Verification Complete ==='
