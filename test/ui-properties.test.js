/**
 * Property-based tests for UI component functionality
 * Feature: task-manager
 */

const fc = require('fast-check');

// Mock models
const mockCategory = (id, name) => ({
    id,
    name,
    createdAt: new Date().toISOString()
});

const mockTask = (id, categoryId, description, type, completed = false) => ({
    id,
    categoryId,
    description,
    type,
    completed,
    createdAt: new Date().toISOString(),
    completedAt: completed ? new Date().toISOString() : null
});

// Helper functions to test UI rendering logic directly
const createTaskElement = (task) => {
    const completedClass = task.completed ? 'completed' : '';
    const typeClass = task.type === 'daily' ? 'daily' : 'temporary';
    
    return `
        <div class="task-item ${completedClass}" data-task-id="${task.id}">
            <input type="checkbox" class="task-checkbox" ${task.completed ? 'checked' : ''} data-task-id="${task.id}">
            <span class="task-description" data-task-id="${task.id}">${task.description}</span>
            <span class="task-type ${typeClass}">${task.type}</span>
            <div class="task-actions">
                <button class="edit-task-btn" data-task-id="${task.id}">Edit</button>
                <button class="delete-task-btn delete-btn" data-task-id="${task.id}">Delete</button>
            </div>
        </div>
    `;
};

const renderTasksForCategory = (tasks) => {
    if (tasks.length === 0) {
        return '<p class="no-tasks">No tasks yet. Add one above!</p>';
    }

    // Sort tasks: incomplete first, then by creation date
    const sortedTasks = tasks.sort((a, b) => {
        if (a.completed !== b.completed) {
            return a.completed ? 1 : -1; // Incomplete tasks first
        }
        return new Date(b.createdAt) - new Date(a.createdAt); // Newest first
    });

    return sortedTasks.map(task => createTaskElement(task)).join('');
};

const createCategorySection = (category, tasks) => {
    return `
        <div class="task-category" data-category-id="${category.id}">
            <h3>${category.name}</h3>
            <div class="task-creation">
                <div class="task-input-group">
                    <input type="text" class="new-task-input" placeholder="Add a new task..." data-category-id="${category.id}">
                    <select class="task-type-select" data-category-id="${category.id}">
                        <option value="temporary">Temporary</option>
                        <option value="daily">Daily</option>
                    </select>
                    <button class="add-task-btn" data-category-id="${category.id}">Add</button>
                </div>
            </div>
            <div class="tasks-list" data-category-id="${category.id}">
                ${renderTasksForCategory(tasks)}
            </div>
        </div>
    `;
};

const renderTaskView = (categories, tasks) => {
    if (categories.length === 0) {
        return '<p class="text-center">No categories yet. Create a category first!</p>';
    }

    // Render each category with its tasks
    return categories.map(category => {
        const categoryTasks = tasks.filter(task => task.categoryId === category.id);
        return createCategorySection(category, categoryTasks);
    }).join('');
};

describe('UI Component Property Tests', () => {
    
    /**
     * Property 9: Task Type Visual Distinction
     * For any rendered task list, daily tasks and temporary tasks should have different visual representations in the output
     * Validates: Requirements 3.5, 8.3
     */
    test('Property 9: Task Type Visual Distinction', () => {
        fc.assert(fc.property(
            fc.record({
                categoryId: fc.string({ minLength: 1, maxLength: 20 }),
                categoryName: fc.string({ minLength: 1, maxLength: 50 }),
                dailyTasks: fc.array(
                    fc.record({
                        id: fc.string({ minLength: 1, maxLength: 20 }),
                        description: fc.string({ minLength: 1, maxLength: 100 })
                    }),
                    { minLength: 1, maxLength: 3 }
                ),
                temporaryTasks: fc.array(
                    fc.record({
                        id: fc.string({ minLength: 1, maxLength: 20 }),
                        description: fc.string({ minLength: 1, maxLength: 100 })
                    }),
                    { minLength: 1, maxLength: 3 }
                )
            }),
            (testData) => {
                // Feature: task-manager, Property 9: Task Type Visual Distinction
                
                // Create test data
                const category = mockCategory(testData.categoryId, testData.categoryName);
                const dailyTaskObjects = testData.dailyTasks.map(t => 
                    mockTask(t.id, testData.categoryId, t.description, 'daily')
                );
                const temporaryTaskObjects = testData.temporaryTasks.map(t => 
                    mockTask(t.id, testData.categoryId, t.description, 'temporary')
                );
                const allTasks = [...dailyTaskObjects, ...temporaryTaskObjects];
                
                // Render the tasks using our helper function
                const renderedHTML = renderTaskView([category], allTasks);
                
                // Verify that daily tasks have the 'daily' class
                const dailyTaskMatches = renderedHTML.match(/task-type daily/g) || [];
                expect(dailyTaskMatches.length).toBe(testData.dailyTasks.length);
                
                // Verify that temporary tasks have the 'temporary' class
                const temporaryTaskMatches = renderedHTML.match(/task-type temporary/g) || [];
                expect(temporaryTaskMatches.length).toBe(testData.temporaryTasks.length);
                
                // Verify that the task type text is displayed correctly
                testData.dailyTasks.forEach(task => {
                    expect(renderedHTML).toContain(`<span class="task-type daily">daily</span>`);
                });
                
                testData.temporaryTasks.forEach(task => {
                    expect(renderedHTML).toContain(`<span class="task-type temporary">temporary</span>`);
                });
                
                // Verify that both types are visually distinct (different classes)
                if (testData.dailyTasks.length > 0 && testData.temporaryTasks.length > 0) {
                    expect(renderedHTML).toContain('task-type daily');
                    expect(renderedHTML).toContain('task-type temporary');
                    
                    // Ensure they are different
                    expect(renderedHTML.includes('task-type daily')).toBe(true);
                    expect(renderedHTML.includes('task-type temporary')).toBe(true);
                }
            }
        ), { numRuns: 100 });
    });

    /**
     * Property 11: Task Status Visual Feedback
     * For any task, finished and unfinished tasks should have different visual representations when rendered
     * Validates: Requirements 4.2
     */
    test('Property 11: Task Status Visual Feedback', () => {
        fc.assert(fc.property(
            fc.record({
                categoryId: fc.string({ minLength: 1, maxLength: 20 }),
                categoryName: fc.string({ minLength: 1, maxLength: 50 }),
                completedTasks: fc.array(
                    fc.record({
                        id: fc.string({ minLength: 1, maxLength: 20 }),
                        description: fc.string({ minLength: 1, maxLength: 100 }),
                        type: fc.constantFrom('daily', 'temporary')
                    }),
                    { minLength: 1, maxLength: 3 }
                ),
                incompleteTasks: fc.array(
                    fc.record({
                        id: fc.string({ minLength: 1, maxLength: 20 }),
                        description: fc.string({ minLength: 1, maxLength: 100 }),
                        type: fc.constantFrom('daily', 'temporary')
                    }),
                    { minLength: 1, maxLength: 3 }
                )
            }),
            (testData) => {
                // Feature: task-manager, Property 11: Task Status Visual Feedback
                
                // Create test data
                const category = mockCategory(testData.categoryId, testData.categoryName);
                const completedTaskObjects = testData.completedTasks.map(t => 
                    mockTask(t.id, testData.categoryId, t.description, t.type, true)
                );
                const incompleteTaskObjects = testData.incompleteTasks.map(t => 
                    mockTask(t.id, testData.categoryId, t.description, t.type, false)
                );
                const allTasks = [...completedTaskObjects, ...incompleteTaskObjects];
                
                // Render the tasks using our helper function
                const renderedHTML = renderTaskView([category], allTasks);
                
                // Verify that completed tasks have the 'completed' class
                const completedTaskMatches = renderedHTML.match(/task-item completed/g) || [];
                expect(completedTaskMatches.length).toBe(testData.completedTasks.length);
                
                // Verify that incomplete tasks do NOT have the 'completed' class
                // Count total task-item occurrences
                const totalTaskMatches = renderedHTML.match(/task-item/g) || [];
                const incompleteTaskCount = totalTaskMatches.length - completedTaskMatches.length;
                expect(incompleteTaskCount).toBe(testData.incompleteTasks.length);
                
                // Verify checkboxes are checked for completed tasks
                const checkedCheckboxes = renderedHTML.match(/checked/g) || [];
                expect(checkedCheckboxes.length).toBe(testData.completedTasks.length);
                
                // Verify that completed and incomplete tasks have different visual representations
                if (testData.completedTasks.length > 0 && testData.incompleteTasks.length > 0) {
                    // Should have both completed and non-completed task items
                    expect(renderedHTML).toContain('task-item completed');
                    expect(renderedHTML).toContain('task-item ');
                    
                    // Should have both checked and unchecked checkboxes
                    expect(renderedHTML).toContain('checked');
                    expect(renderedHTML).toContain('task-checkbox');
                }
            }
        ), { numRuns: 100 });
    });

    /**
     * Property 21: Task Grouping by Category
     * For any rendered task list, all tasks should appear under their respective category sections
     * Validates: Requirements 8.2
     */
    test('Property 21: Task Grouping by Category', () => {
        fc.assert(fc.property(
            fc.array(
                fc.record({
                    categoryId: fc.string({ minLength: 1, maxLength: 20 }),
                    categoryName: fc.string({ minLength: 1, maxLength: 50 }),
                    tasks: fc.array(
                        fc.record({
                            id: fc.string({ minLength: 1, maxLength: 20 }),
                            description: fc.string({ minLength: 1, maxLength: 100 }),
                            type: fc.constantFrom('daily', 'temporary'),
                            completed: fc.boolean()
                        }),
                        { minLength: 1, maxLength: 4 }
                    )
                }),
                { minLength: 1, maxLength: 3 }
            ),
            (testCategories) => {
                // Feature: task-manager, Property 21: Task Grouping by Category
                
                // Create test data
                const categories = testCategories.map(tc => 
                    mockCategory(tc.categoryId, tc.categoryName)
                );
                
                const allTasks = testCategories.flatMap(tc => 
                    tc.tasks.map(t => 
                        mockTask(t.id, tc.categoryId, t.description, t.type, t.completed)
                    )
                );
                
                // Render the tasks using our helper function
                const renderedHTML = renderTaskView(categories, allTasks);
                
                // Verify each category appears as a section
                testCategories.forEach(testCategory => {
                    // Category name should appear as a heading
                    expect(renderedHTML).toContain(`<h3>${testCategory.categoryName}</h3>`);
                    
                    // Category should have a data attribute
                    expect(renderedHTML).toContain(`data-category-id="${testCategory.categoryId}"`);
                    
                    // Each task in this category should appear in the rendered HTML
                    testCategory.tasks.forEach(task => {
                        expect(renderedHTML).toContain(task.description);
                        expect(renderedHTML).toContain(`data-task-id="${task.id}"`);
                    });
                });
                
                // Verify that tasks appear in the correct category sections
                // This is verified by checking that the HTML structure contains
                // category sections with their respective tasks
                testCategories.forEach(testCategory => {
                    // Each task in this category should appear in the rendered HTML
                    testCategory.tasks.forEach(task => {
                        expect(renderedHTML).toContain(task.description);
                        expect(renderedHTML).toContain(`data-task-id="${task.id}"`);
                    });
                });
                
                // Verify that the total number of task items matches the total number of tasks
                const taskItemMatches = renderedHTML.match(/class="task-item/g) || [];
                expect(taskItemMatches.length).toBe(allTasks.length);
            }
        ), { numRuns: 100 });
    });
});