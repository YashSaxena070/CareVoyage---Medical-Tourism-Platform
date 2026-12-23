-- The audit trail can only grow. V6 stops changes and deletions row by row, this also stops emptying the whole table.
CREATE TRIGGER audit_logs_no_truncate BEFORE TRUNCATE ON audit_logs FOR EACH STATEMENT EXECUTE FUNCTION reject_audit_change();

-- On a server with separate database users (deploy/postgres/init.sh) the application does not even have the right to change entries.
DO $$
DECLARE
    app_user text;
BEGIN
    FOR app_user IN SELECT DISTINCT grantee FROM information_schema.role_table_grants
                    WHERE table_schema = current_schema() AND table_name = 'audit_logs' AND grantee NOT IN (current_user, 'PUBLIC') LOOP
        EXECUTE format('REVOKE UPDATE, DELETE, TRUNCATE ON audit_logs FROM %I', app_user);
    END LOOP;
END $$;
