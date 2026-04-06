const { exec } = require('child_process');
const util = require('util');
const execPromise = util.promisify(exec);

console.log('🔍 Checking Workflow Platform Services...\n');

async function checkService(name, command, successPattern) {
  try {
    const { stdout, stderr } = await execPromise(command);
    const output = stdout + stderr;
    
    if (successPattern.test(output)) {
      console.log(`✅ ${name}: Running`);
      return true;
    } else {
      console.log(`❌ ${name}: Not responding correctly`);
      return false;
    }
  } catch (error) {
    console.log(`❌ ${name}: Not running`);
    return false;
  }
}

async function main() {
  const checks = [
    {
      name: 'Docker',
      command: 'docker --version',
      pattern: /Docker version/
    },
    {
      name: 'PostgreSQL Container',
      command: 'docker compose ps postgres',
      pattern: /workflow-postgres.*Up/
    },
    {
      name: 'Redis Container',
      command: 'docker compose ps redis',
      pattern: /workflow-redis.*Up/
    },
    {
      name: 'MinIO Container',
      command: 'docker compose ps minio',
      pattern: /workflow-minio.*Up/
    }
  ];

  let allGood = true;
  
  for (const check of checks) {
    const result = await checkService(check.name, check.command, check.pattern);
    if (!result) allGood = false;
  }

  console.log('\n' + '='.repeat(50));
  
  if (allGood) {
    console.log('✨ All services are running!\n');
    console.log('🌐 Access URLs:');
    console.log('   - PostgreSQL: localhost:5432');
    console.log('   - Redis: localhost:6379');
    console.log('   - MinIO Console: http://localhost:9001\n');
    console.log('📚 Next steps:');
    console.log('   - Read: SETUP_COMPLETE.md');
    console.log('   - Create: packages/shared/');
    console.log('   - Follow: IMPLEMENTATION_CHECKLIST.md\n');
  } else {
    console.log('⚠️  Some services are not running.\n');
    console.log('🔧 To start services:');
    console.log('   docker compose up -d\n');
    console.log('📋 To check logs:');
    console.log('   docker compose logs -f\n');
  }
}

main().catch(console.error);
