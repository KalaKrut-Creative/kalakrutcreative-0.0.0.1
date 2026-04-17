
import { execSync } from 'child_process';
import fs from 'fs';
import path from 'path';

const contractsDir = path.resolve(process.cwd(), 'contracts');
const sourceDir = path.resolve(process.cwd(), 'artifacts', 'contracts');
const destDir = path.resolve(process.cwd(), 'src', 'abis');

const getContractSubfolders = (dir) => {
    if (!fs.existsSync(dir)) {
        console.warn(`Source directory does not exist: ${dir}`);
        console.warn('This might be because there are no contracts to compile or compilation failed.');
        return [];
    }
    return fs.readdirSync(dir, { withFileTypes: true })
        .filter(dirent => dirent.isDirectory())
        .map(dirent => dirent.name);
}

try {
    // 1. Compile contracts - skip if no contracts directory exists
    console.log('Checking for smart contracts...');
    if (!fs.existsSync(contractsDir)) {
        console.warn(`Contracts directory not found at ${contractsDir}`);
        console.warn('Skipping hardhat compilation - no contracts to compile.');
    } else {
        console.log('Compiling smart contracts...');
        try {
            execSync('npx hardhat compile --config hardhat.config.cjs', { stdio: 'inherit', cwd: process.cwd() });
            console.log('Compilation successful.');
        } catch (compileError) {
            console.error('Hardhat compilation failed. Exiting ABI sync.', compileError);
            process.exit(1);
        }
    }

    // 2. Ensure destination directory exists and is clean
    if (!fs.existsSync(destDir)) {
        fs.mkdirSync(destDir, { recursive: true });
    } else {
        const filesToRemove = fs.readdirSync(destDir);
        for (const file of filesToRemove) {
            fs.unlinkSync(path.join(destDir, file));
        }
        console.log(`Cleaned destination directory: ${destDir}`);
    }

    // 3. Sync ABIs
    console.log(`Syncing ABIs from ${sourceDir} to ${destDir}...`);

    const contractFolders = getContractSubfolders(sourceDir);

    if (contractFolders.length === 0) {
        console.warn('No contract artifacts found to sync. This could be because compilation failed or there are no contracts.');
    } else {
        contractFolders.forEach(folder => {
            const folderPath = path.join(sourceDir, folder);
            const files = fs.readdirSync(folderPath);

            const abiFile = files.find(file => file.endsWith('.json') && !file.endsWith('.dbg.json'));

            if (abiFile) {
                const sourceFile = path.join(folderPath, abiFile);
                const destFile = path.join(destDir, abiFile);

                fs.copyFileSync(sourceFile, destFile);
                console.log(`Copied ${abiFile} to ${destDir}`);
            }
        });
    }

    console.log('ABI sync complete.');

} catch (error) {
    console.error('An error occurred during the ABI sync process:', error);
    process.exit(1);
}
