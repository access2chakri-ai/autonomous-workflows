# Git Setup and Commit Guide

## Step 1: Check if Git is Installed

```bash
git --version
```

If not installed, download from: https://git-scm.com/downloads

## Step 2: Configure Git (First Time Only)

```bash
# Set your name
git config --global user.name "Your Name"

# Set your email (use your GitHub email)
git config --global user.email "your.email@example.com"

# Verify configuration
git config --list
```

## Step 3: Initialize Git Repository (if not already done)

```bash
# Check if git is already initialized
git status

# If you see "not a git repository", initialize it:
git init
```

## Step 4: Create a Repository on GitHub

1. Go to https://github.com
2. Click the "+" icon in the top right
3. Select "New repository"
4. Fill in:
   - Repository name: `workflow-automation-platform` (or your choice)
   - Description: "Enterprise workflow automation platform with AI agents"
   - Choose: Public or Private
   - **DO NOT** check "Initialize with README" (we already have one)
5. Click "Create repository"

## Step 5: Connect Local Repository to GitHub

After creating the repository, GitHub will show you commands. Use these:

```bash
# Add the remote repository
git remote add origin https://github.com/YOUR_USERNAME/YOUR_REPO_NAME.git

# Verify remote was added
git remote -v
```

**Example:**
```bash
git remote add origin https://github.com/johndoe/workflow-automation-platform.git
```

## Step 6: Stage All Files

```bash
# Add all files to staging
git add .

# Check what will be committed
git status
```

You should see files like:
- README.md
- package.json
- packages/
- prisma/
- etc.

You should NOT see:
- .env (should be ignored)
- node_modules/ (should be ignored)
- uploads/ (should be ignored)
- exports/ (should be ignored)

## Step 7: Create Your First Commit

```bash
git commit -m "Initial commit: Enterprise workflow automation platform

Features:
- Visual workflow designer with drag-and-drop
- AI-powered document processing with Claude
- Custom AI agents with knowledge base
- Real-time execution monitoring
- Run history with detailed viewer
- Excel export and downloads
- Multi-workspace support

Tech Stack:
- Frontend: React 18, TypeScript, Vite, TailwindCSS
- Backend: Node.js, Express, Prisma, BullMQ
- Database: PostgreSQL, Redis, MinIO
- AI: Anthropic Claude API"
```

## Step 8: Push to GitHub

```bash
# Push to main branch
git push -u origin main

# If you get an error about 'master' vs 'main', try:
git branch -M main
git push -u origin main
```

## Step 9: Verify on GitHub

1. Go to your repository URL: `https://github.com/YOUR_USERNAME/YOUR_REPO_NAME`
2. Verify:
   - ✅ README.md is displayed
   - ✅ All source code is present
   - ✅ .env is NOT visible (should be ignored)
   - ✅ node_modules/ is NOT visible

## Authentication Options

### Option 1: HTTPS (Recommended for beginners)

When you push, you'll be prompted for credentials:
- Username: Your GitHub username
- Password: Use a **Personal Access Token** (not your GitHub password)

**Create a Personal Access Token:**
1. Go to GitHub → Settings → Developer settings → Personal access tokens → Tokens (classic)
2. Click "Generate new token (classic)"
3. Give it a name: "Workflow Platform"
4. Select scopes: `repo` (full control of private repositories)
5. Click "Generate token"
6. **Copy the token** (you won't see it again!)
7. Use this token as your password when pushing

### Option 2: SSH (More secure, no password needed)

**Generate SSH Key:**
```bash
# Generate SSH key
ssh-keygen -t ed25519 -C "your.email@example.com"

# Press Enter to accept default location
# Press Enter twice for no passphrase (or set one)

# Copy the public key
cat ~/.ssh/id_ed25519.pub
```

**Add SSH Key to GitHub:**
1. Go to GitHub → Settings → SSH and GPG keys
2. Click "New SSH key"
3. Title: "My Computer"
4. Paste the public key
5. Click "Add SSH key"

**Use SSH URL:**
```bash
# Remove HTTPS remote
git remote remove origin

# Add SSH remote
git remote add origin git@github.com:YOUR_USERNAME/YOUR_REPO_NAME.git

# Push
git push -u origin main
```

## Common Issues and Solutions

### Issue 1: "Permission denied"
**Solution:** Use a Personal Access Token instead of your password, or set up SSH keys.

### Issue 2: "Repository not found"
**Solution:** Check the repository URL is correct:
```bash
git remote -v
```

### Issue 3: "Failed to push some refs"
**Solution:** Pull first, then push:
```bash
git pull origin main --rebase
git push -u origin main
```

### Issue 4: "Support for password authentication was removed"
**Solution:** Use a Personal Access Token instead of your password.

## Quick Reference Commands

```bash
# Check status
git status

# Add files
git add .

# Commit
git commit -m "Your message"

# Push
git push

# Pull latest changes
git pull

# View commit history
git log --oneline

# View remote URL
git remote -v

# Change remote URL
git remote set-url origin NEW_URL
```

## Future Commits

After the initial setup, committing is simple:

```bash
# 1. Make your changes to code

# 2. Check what changed
git status

# 3. Add changes
git add .

# 4. Commit with message
git commit -m "Add new feature: workflow templates"

# 5. Push to GitHub
git push
```

## Best Practices

1. **Commit often** - Small, focused commits are better
2. **Write clear messages** - Describe what and why
3. **Pull before push** - Avoid conflicts
4. **Never commit secrets** - Always check .gitignore
5. **Review before commit** - Use `git status` and `git diff`

## Example Workflow

```bash
# Daily workflow
git pull                          # Get latest changes
# ... make your changes ...
git status                        # See what changed
git add .                         # Stage changes
git commit -m "Add feature X"     # Commit
git push                          # Push to GitHub
```

## Need Help?

- Git Documentation: https://git-scm.com/doc
- GitHub Guides: https://guides.github.com/
- Git Cheat Sheet: https://education.github.com/git-cheat-sheet-education.pdf

---

**Ready to commit?** Follow the steps above and your code will be safely on GitHub! 🚀
