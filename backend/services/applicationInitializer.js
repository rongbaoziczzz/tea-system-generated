export const initializeApplication = async ({
  database,
  ensureMigrationSchema,
  initializeUserAuth,
  ensureHistorySchema,
  ensureBusinessStateSchema,
  ensureDeviceSchema,
  runMigrations,
}) => {
  await database.query('SELECT 1')
  await ensureMigrationSchema()
  await Promise.all([
    initializeUserAuth(),
    ensureHistorySchema(),
    ensureBusinessStateSchema(),
  ])
  await ensureDeviceSchema()
  return runMigrations()
}

