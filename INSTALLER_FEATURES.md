# Windows Installer - Enhanced Features

## 🎯 Automatic Dependency Checking

The installer now **automatically checks for and helps install missing dependencies**!

### What Gets Checked

#### 1. Node.js (Required)
- **Checks:** If Node.js is installed
- **Validates:** Version is v18 or higher
- **Action if missing:**
  - Shows error message
  - Offers to open Node.js download page
  - Provides clear installation instructions
  - Exits gracefully with helpful message

#### 2. Node.js Version (Warning)
- **Checks:** Installed version
- **Validates:** v18+ recommended
- **Action if old version:**
  - Shows warning (installation continues)
  - Recommends updating
  - Provides download link

### Installation Flow

```
Run install.bat
     ↓
Check Node.js installed?
     ├─ NO  → Offer to open download page
     │        Exit with instructions
     │
     └─ YES → Check version >= 18?
              ├─ NO  → Show warning, continue
              │
              └─ YES → All requirements met!
                       Proceed with installation
```

## 📋 Helper Scripts Included

### 1. check-requirements.bat
**Standalone requirements checker**

Checks:
- ✅ Node.js installation and version
- ✅ Chrome browser (checks common install locations)
- ✅ Network connectivity

Usage:
```cmd
check-requirements.bat
```

Shows summary:
- ✅ All requirements met
- ⚠️ Warnings (optional items)
- ❌ Missing requirements (blocks install)

### 2. download-node.bat
**Node.js installation helper**

- Opens Node.js download page
- Provides step-by-step instructions
- Reminds about terminal restart

Usage:
```cmd
download-node.bat
```

## 🎨 User Experience Improvements

### Color-Coded Messages
- 🟢 **Green (0A):** Normal operation, success
- 🟡 **Yellow (0E):** Warnings, can continue
- 🔴 **Red (0C):** Errors, cannot continue
- ⚪ **White (0F):** Info, checks

### Interactive Choices
- Uses Windows `choice` command
- Clear numbered options
- Keyboard-only navigation
- No mouse required

### Error Handling
- Graceful failures
- Clear error messages
- Next steps provided
- Exit codes set properly

## 📦 What's In The Installer

```
installer/
├── install.bat                    # Main installer (with checks)
├── uninstall.bat                  # Uninstaller
├── check-requirements.bat         # Standalone checker
├── download-node.bat              # Node.js helper
├── README.txt                     # Setup instructions
├── extension/                     # Chrome extension
│   ├── background.js
│   ├── content.js
│   ├── setup.js (auto IP detection)
│   ├── lib/
│   │   └── socket.io.esm.min.js  # Bundled dependency
│   └── ...
├── web/                          # Mobile controller
│   └── ...
└── bin/                          # Server
    └── server/
        └── index.js
```

## 🚀 Installation Process

### Step 1: Pre-Flight Checks (Automatic)
```
Checking requirements...
  [OK] Node.js detected: v22.23.5
  
All requirements met!
```

### Step 2: Installation
```
Creating installation directory...
Copying files...
Creating shortcuts...
```

### Step 3: Completion
```
Installation Complete!
- Desktop shortcut created
- Start Menu entries created
- Chrome extensions page opened
```

## ⚠️ Error Scenarios Handled

### Scenario 1: Node.js Not Installed
```
[ERROR] Node.js is not installed!

YouTube Music Connect requires Node.js 18 or higher.

Would you like to download Node.js now?
1. Yes - Open Node.js download page
2. No  - Exit installer
```

**Result:** Opens https://nodejs.org/ or exits cleanly

### Scenario 2: Old Node.js Version
```
[WARNING] Node.js version is older than v18
Current version: v16.14.0
Recommended: v18 or higher

The installer will continue, but you may encounter issues.
Consider updating Node.js from https://nodejs.org/
```

**Result:** Installation continues with warning

### Scenario 3: All Requirements Met
```
[OK] Node.js detected: v22.23.5

All requirements met!
```

**Result:** Installation proceeds smoothly

## 🎯 Benefits

### For Users
- ✅ No surprises during installation
- ✅ Clear error messages if something is wrong
- ✅ Guided through fixing issues
- ✅ One-click dependency installation
- ✅ Can check requirements before installing

### For Support
- ✅ Fewer "it doesn't work" issues
- ✅ Users self-diagnose problems
- ✅ Clear error states
- ✅ Logged requirements in output

## 💡 Technical Details

### Detection Methods

**Node.js:**
```batch
where node >nul 2>nul
if %ERRORLEVEL% NEQ 0 (
    REM Not installed
)
```

**Version Parsing:**
```batch
for /f "tokens=*" %%i in ('node -v') do set NODE_VERSION=%%i
REM Output: v22.23.5

set NODE_MAJOR=%NODE_VERSION:~1%
for /f "delims=." %%a in ("%NODE_MAJOR%") do set NODE_MAJOR=%%a
REM Output: 22
```

**Chrome Detection:**
```batch
Common paths:
- C:\Program Files\Google\Chrome\Application\chrome.exe
- C:\Program Files (x86)\Google\Chrome\Application\chrome.exe
- %LOCALAPPDATA%\Google\Chrome\Application\chrome.exe
```

### Exit Codes
- **0:** Success
- **1:** Missing requirements, user cancelled
- **2:** Installation failed

## 📝 Usage Examples

### Normal Installation
```cmd
> install.bat
Checking requirements...
[OK] Node.js detected: v22.23.5
All requirements met!
Press any key to continue . . .
Creating installation directory...
...
Installation Complete!
```

### Check Requirements First
```cmd
> check-requirements.bat

[1/3] Checking for Node.js...
  [OK] Node.js found: v22.23.5

[2/3] Checking for Chrome...
  [OK] Chrome found

[3/3] Checking network connectivity...
  [OK] Network connection available

[OK] All requirements met!
You are ready to install YouTube Music Connect.
```

### Install Node.js
```cmd
> download-node.bat
Opening Node.js download page...
Please:
1. Download the Windows Installer (.msi)
2. Run the installer
...
```

## 🔄 Future Enhancements

Potential additions:
- [ ] Auto-download and install Node.js
- [ ] Check for Chrome extension compatibility
- [ ] Verify network ports (3737) available
- [ ] Test WebSocket connectivity
- [ ] Offline installer with Node.js bundled
- [ ] Silent installation mode

## ✅ Testing

Tested scenarios:
- ✅ Node.js installed, correct version
- ✅ Node.js installed, old version
- ✅ Node.js not installed
- ✅ User chooses to download Node.js
- ✅ User cancels installation
- ✅ Standalone checker works
- ✅ Helper scripts work

## 🎉 Summary

The installer is now **production-ready** with:
- Automatic requirement checking
- Interactive error handling
- Helper tools for troubleshooting
- Color-coded user experience
- Clear error messages
- Graceful failure modes

**No more "why doesn't it work?" issues!** 🚀
