# 📋 Task Manager

> A secure, client-side task management web application with password protection and local data persistence.

[![Tests](https://img.shields.io/badge/tests-115%20passing-brightgreen)](https://github.com/yourusername/task-manager)
[![Coverage](https://img.shields.io/badge/coverage-100%25-brightgreen)](https://github.com/yourusername/task-manager)
[![License](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

## ✨ Features

### 🔐 **Security & Privacy**
- **Password Protection**: Secure access to your personal tasks
- **Local Storage**: All data stays in your browser - no cloud dependencies
- **Data Export/Import**: Backup and restore your data with password protection

### 📊 **Task Management**
- **Category Organization**: Group tasks by projects or contexts
- **Daily Tasks**: Recurring tasks that reset automatically each day
- **Temporary Tasks**: One-time tasks for specific needs
- **Progress Tracking**: View completion statistics, streaks, and history

### 🎨 **User Experience**
- **Responsive Design**: Optimized for desktop and mobile devices
- **Clean Interface**: Minimalist design focused on productivity
- **Real-time Updates**: Instant feedback and smooth interactions
- **Offline Ready**: Works without internet connection

## 🚀 Quick Start

### Option 1: Direct Usage
1. Clone or download this repository
2. Open `index.html` in your web browser
3. Set up your password on first visit
4. Start organizing your tasks!

### Option 2: Local Development
```bash
# Clone the repository
git clone https://github.com/yourusername/task-manager.git
cd task-manager

# Install development dependencies
npm install

# Run tests
npm test

# Run tests with coverage
npm run test:coverage
```

## 📁 Project Structure

```
task-manager/
├── 📄 index.html              # Main application entry point
├── 🎨 styles/
│   └── main.css              # Application styles
├── ⚡ js/
│   ├── 📊 models/            # Data models (Task, Category, etc.)
│   ├── 🖼️  views/             # UI components and rendering
│   ├── 🎮 controllers/       # Application logic and coordination
│   ├── 🔧 services/          # Business logic and data processing
│   └── 🛠️  utils/            # Utility functions and helpers
├── 🧪 test/                  # Comprehensive test suite
│   ├── **/*.test.js         # Unit and integration tests
│   └── setup.js             # Test configuration
└── 📋 .kiro/specs/           # Project specifications
    ├── task-manager/        # Core task management specs
    └── data-export-import/  # Export/import feature specs
```

## 🧪 Testing

This project includes comprehensive testing with both unit tests and property-based tests:

```bash
# Run all tests
npm test

# Run tests in watch mode
npm run test:watch

# Generate coverage report
npm run test:coverage
```

**Test Coverage:**
- ✅ 115 tests passing
- ✅ 14 test suites
- ✅ Property-based testing for correctness validation
- ✅ Integration tests for end-to-end workflows

## 🏗️ Architecture

### Design Principles
- **MVC Pattern**: Clean separation of concerns
- **Modular Design**: Loosely coupled components
- **Property-Based Testing**: Formal correctness validation
- **Progressive Enhancement**: Works without JavaScript (basic functionality)

### Key Components
- **Models**: Data structures and validation logic
- **Views**: UI rendering and user interaction
- **Controllers**: Business logic and state management
- **Services**: Reusable business operations
- **Storage**: Local persistence with encryption support

## 🔧 Development

### Prerequisites
- Modern web browser (Chrome, Firefox, Safari, Edge)
- Node.js 16+ (for development and testing)

### Technology Stack
- **Frontend**: Vanilla JavaScript (ES6+), HTML5, CSS3
- **Testing**: Jest, fast-check (property-based testing)
- **Storage**: Browser LocalStorage with encryption
- **Architecture**: Model-View-Controller (MVC)

### Code Quality
- **ESLint**: Code linting and style enforcement
- **Property-Based Testing**: Correctness validation across input ranges
- **Integration Testing**: End-to-end workflow validation
- **Specification-Driven Development**: Formal requirements and design docs

## 📖 Documentation

Detailed specifications are available in the `.kiro/specs/` directory:

### Core Features
- [`task-manager/requirements.md`](.kiro/specs/task-manager/requirements.md) - Core feature requirements
- [`task-manager/design.md`](.kiro/specs/task-manager/design.md) - System architecture and design
- [`task-manager/tasks.md`](.kiro/specs/task-manager/tasks.md) - Implementation roadmap

### Export/Import Feature
- [`data-export-import/requirements.md`](.kiro/specs/data-export-import/requirements.md) - Export/import requirements
- [`data-export-import/design.md`](.kiro/specs/data-export-import/design.md) - Export/import system design
- [`data-export-import/tasks.md`](.kiro/specs/data-export-import/tasks.md) - Implementation tasks

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Make your changes following the existing code style
4. Add tests for new functionality
5. Ensure all tests pass (`npm test`)
6. Commit your changes (`git commit -m 'Add amazing feature'`)
7. Push to the branch (`git push origin feature/amazing-feature`)
8. Open a Pull Request

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 🙏 Acknowledgments

- Built with specification-driven development methodology
- Property-based testing inspired by QuickCheck
- Clean architecture principles from Uncle Bob Martin
- Responsive design patterns from modern web standards

---

**Made with ❤️ for productivity enthusiasts**