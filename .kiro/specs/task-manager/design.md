# Design Document: Task Manager

## Overview

The Task Manager is a client-side web application built with vanilla JavaScript, HTML, and CSS following the Model-View-Controller (MVC) architectural pattern. The application provides a clean, responsive interface for managing tasks across different categories, supporting both recurring daily tasks and one-time temporary tasks. All data is persisted locally using the browser's localStorage API, ensuring data persistence across sessions without requiring a backend server.

## Architecture

The application follows a modular MVC architecture with clear separation of concerns:

- **Model Layer**: Manages data structures, business logic, and localStorage operations
- **View Layer**: Handles DOM manipulation, user interface rendering, and event binding
- **Controller Layer**: Coordinates between Model and View, handles user interactions, and manages application state

The architecture supports offline-first functionality with immediate local persistence, making it suitable for personal productivity use without network dependencies.

## Components and Interfaces

### Core Models

**Category Model**
- Properties: `id`, `name`, `createdAt`
- Methods: `create()`, `update()`, `delete()`, `getAll()`
- Manages category lifecycle and validation

**Task Model**
- Properties: `id`, `categoryId`, `description`, `type` (daily/temporary), `completed`, `createdAt`, `completedAt`
- Methods: `create()`, `update()`, `delete()`, `toggle()`, `getByCategory()`, `getHistory()`
- Handles task operations and status management

**Task History Model**
- Properties: `id`, `taskId`, `categoryId`, `taskDescription`, `action` (completed/uncompleted), `timestamp`
- Methods: `create()`, `getByDateRange()`, `getByCategory()`, `getByTask()`, `getAll()`
- Manages historical records of task status changes

**Daily Task Reset Service**
- Automatically resets daily task completion status at day boundaries
- Tracks last reset date to handle application reopening after days

### View Components

**Category View**
- Renders category list and management interface
- Handles category creation, editing, and deletion UI
- Displays task counts and completion statistics per category

**Task View**
- Renders task lists grouped by category
- Provides task creation, editing, and completion toggle interfaces
- Distinguishes between daily and temporary tasks visually

**Summary View**
- Displays progress statistics and completion percentages
- Shows daily task completion streaks
- Provides overview of today's progress

**History View**
- Renders chronological list of task completion events
- Provides date range and category filtering controls
- Displays completion patterns and trends for daily tasks
- Shows detailed timestamps and task context for each event

**Auth View**
- Renders login screen with password input
- Displays authentication errors
- Handles login form submission
- Renders password change interface for authenticated users
- Displays password change confirmation and error messages

### Controllers

**Auth Controller**
- Manages user authentication and session state
- Handles login/logout functionality
- Manages password change operations with current password validation
- Protects access to main application features

**App Controller**
- Main application coordinator
- Handles routing and high-level state management
- Manages daily reset logic on application startup
- Enforces authentication requirements

**Category Controller**
- Manages category-related user interactions
- Coordinates between Category Model and Category View
- Handles category CRUD operations

**Task Controller**
- Manages task-related user interactions
- Coordinates between Task Model and Task View
- Handles task CRUD operations and status toggling
- Records task completion history events

**History Controller**
- Manages history view interactions
- Coordinates between Task History Model and History View
- Handles filtering and date range selection
- Provides historical data analysis and presentation

## Data Models

### Storage Schema

**Categories Collection**
```javascript
{
  categories: [
    {
      id: "uuid",
      name: "string",
      createdAt: "ISO date string"
    }
  ]
}
```

**Tasks Collection**
```javascript
{
  tasks: [
    {
      id: "uuid",
      categoryId: "uuid",
      description: "string",
      type: "daily" | "temporary",
      completed: boolean,
      createdAt: "ISO date string",
      completedAt: "ISO date string | null"
    }
  ]
}
```

**Task History Collection**
```javascript
{
  taskHistory: [
    {
      id: "uuid",
      taskId: "uuid",
      categoryId: "uuid",
      taskDescription: "string",
      categoryName: "string",
      action: "completed" | "uncompleted",
      timestamp: "ISO date string"
    }
  ]
}
```

**Application State**
```javascript
{
  lastResetDate: "ISO date string",
  isAuthenticated: boolean,
  settings: {
    theme: "light" | "dark",
    passwordHash: "string" // Simple hash of the password
  }
}
```

### Data Validation Rules

- Category names must be non-empty and unique
- Task descriptions must be non-empty strings
- Task types must be either "daily" or "temporary"
- Task history actions must be either "completed" or "uncompleted"
- All IDs must be valid UUIDs
- Dates must be valid ISO date strings
- History timestamps must be chronologically consistent

## Error Handling

### Storage Error Handling
- Graceful degradation when localStorage is unavailable
- Data corruption detection and recovery mechanisms
- Backup and restore functionality for critical data loss scenarios

### User Input Validation
- Client-side validation for all form inputs
- Clear error messages for invalid data
- Prevention of duplicate category names
- Sanitization of user input to prevent XSS

### Application State Recovery
- Automatic recovery from invalid application states
- Default data initialization for first-time users
- Handling of partial data corruption scenarios

## Testing Strategy

The application will use a dual testing approach combining unit tests for specific functionality and property-based tests for comprehensive validation:

### Unit Testing
- Test specific examples and edge cases for each model method
- Validate UI component rendering with known data sets
- Test error handling scenarios and recovery mechanisms
- Verify localStorage integration with mock storage

### Property-Based Testing
- Use fast-check library for JavaScript property-based testing
- Configure each property test to run minimum 100 iterations
- Test universal properties across all valid inputs
- Each test tagged with format: **Feature: task-manager, Property {number}: {property_text}**

The testing strategy ensures both concrete functionality validation through unit tests and comprehensive correctness verification through property-based testing.

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system—essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Category Creation and Retrieval
*For any* valid category name, creating a category should result in that category appearing in the list of all categories
**Validates: Requirements 1.1, 1.2**

### Property 2: Category Deletion
*For any* existing category, deleting it should result in the category no longer appearing in the system
**Validates: Requirements 1.3**

### Property 3: Cascading Task Deletion
*For any* category with associated tasks, deleting the category should remove all tasks that belonged to that category
**Validates: Requirements 1.4**

### Property 4: Task-Category Association
*For any* task (daily or temporary) created with a specific category, the task should be associated with that category
**Validates: Requirements 2.1, 3.1**

### Property 5: Daily Task Reset
*For any* daily task that is completed, when a new day begins, the task should return to unfinished status
**Validates: Requirements 2.2, 2.5**

### Property 6: Task Description Editing
*For any* task (daily or temporary), updating its description should result in the task having the new description
**Validates: Requirements 2.3, 3.3**

### Property 7: Task Deletion
*For any* existing task (daily or temporary), deleting it should result in the task no longer existing in the system
**Validates: Requirements 2.4, 3.4**

### Property 8: Task Creation with Description
*For any* valid description and category, creating a temporary task should result in a task with that description in that category
**Validates: Requirements 3.2**

### Property 9: Task Type Visual Distinction
*For any* rendered task list, daily tasks and temporary tasks should have different visual representations in the output
**Validates: Requirements 3.5, 7.3**

### Property 10: Task Status Toggle
*For any* task, toggling its status should change it from finished to unfinished or vice versa
**Validates: Requirements 4.1, 4.3**

### Property 11: Task Status Visual Feedback
*For any* task, finished and unfinished tasks should have different visual representations when rendered
**Validates: Requirements 4.2**

### Property 12: Immediate Status Update
*For any* task status change, the change should be immediately reflected in the application state
**Validates: Requirements 4.4**

### Property 13: Data Persistence
*For any* data change (categories, tasks, status), the change should be immediately saved to localStorage
**Validates: Requirements 5.1**

### Property 14: Data Restoration
*For any* saved application state, reloading the application should restore all categories, tasks, and their statuses
**Validates: Requirements 5.2**

### Property 15: Session Persistence Round Trip
*For any* application state, saving then reloading should produce an equivalent application state
**Validates: Requirements 5.3**

### Property 16: Storage Error Resilience
*For any* storage operation failure, the application should continue functioning without losing current session data
**Validates: Requirements 5.4**

### Property 17: Category Statistics Accuracy
*For any* category, the displayed completion statistics should match the actual count of completed vs total tasks in that category
**Validates: Requirements 6.1, 6.3**

### Property 18: Daily Task Completion Percentage
*For any* set of daily tasks, the overall completion percentage should equal (completed daily tasks / total daily tasks) * 100
**Validates: Requirements 6.2**

### Property 19: Today's Progress Accuracy
*For any* current application state, today's progress summary should reflect the current completion status of all tasks
**Validates: Requirements 6.4**

### Property 20: Completion Streak Calculation
*For any* daily task with completion history, the streak count should accurately reflect consecutive days of completion
**Validates: Requirements 6.5**

### Property 21: Task Grouping by Category
*For any* rendered task list, all tasks should appear under their respective category sections
**Validates: Requirements 8.2**

### Property 22: Authentication Required
*For any* unauthenticated user, attempting to access the main application should redirect to the login screen
**Validates: Requirements 7.1**

### Property 23: Correct Password Access
*For any* correct password entry, the user should gain access to the main application
**Validates: Requirements 7.2**

### Property 24: Incorrect Password Rejection
*For any* incorrect password entry, the user should remain on the login screen with an error message
**Validates: Requirements 7.3**

### Property 25: Session Authentication Persistence
*For any* authenticated session, the authentication state should persist until the browser session ends
**Validates: Requirements 7.4**

### Property 26: Automatic Session Logout
*For any* browser session end, the user should be automatically logged out and require re-authentication
**Validates: Requirements 7.5**

### Property 27: Responsive Layout Adaptation
*For any* viewport size change, the interface should adapt appropriately without losing functionality or readability
**Validates: Requirements 9.5**

### Property 28: Task Completion History Recording
*For any* task status change to completed, a history record should be created with the correct timestamp and task information
**Validates: Requirements 8.1**

### Property 29: Task Uncompleted History Recording
*For any* task status change to uncompleted, a history record should be created documenting the status change
**Validates: Requirements 8.2**

### Property 30: History View Completeness
*For any* set of task completion events, the history view should display all recorded events
**Validates: Requirements 8.3**

### Property 31: History Entry Information Accuracy
*For any* history entry, it should contain accurate task name, category, and timestamp information
**Validates: Requirements 8.4**

### Property 32: Date Range Filtering
*For any* date range filter applied to history, only events within that range should be displayed
**Validates: Requirements 8.5**

### Property 33: Category History Filtering
*For any* category filter applied to history, only events from tasks in that category should be displayed
**Validates: Requirements 8.6**

### Property 34: Daily Task Pattern Display
*For any* daily task with multiple completion events, the history should show the completion pattern over time
**Validates: Requirements 8.7**

### Property 35: History Data Persistence
*For any* task completion history, the historical data should persist across browser sessions
**Validates: Requirements 8.8**

### Property 36: Current Password Validation
*For any* password change attempt, the system should validate the current password before allowing any changes
**Validates: Requirements 10.2**

### Property 37: Incorrect Password Rejection
*For any* incorrect current password during password change, the system should display an error message and prevent the change
**Validates: Requirements 10.3**

### Property 38: Password Update Success
*For any* correct current password and valid new password, the system should update the stored password hash
**Validates: Requirements 10.4**

### Property 39: Password Change Confirmation
*For any* successful password change, the system should display a confirmation message
**Validates: Requirements 10.5**

### Property 40: New Password Validation
*For any* empty or whitespace-only new password, the system should reject the password change
**Validates: Requirements 10.6**

### Property 41: Password Change Persistence
*For any* successful password change, the new password hash should be immediately persisted to storage
**Validates: Requirements 10.7**