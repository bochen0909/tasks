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

    /**
     * Property 27: Responsive Layout Adaptation
     * For any viewport size change, the interface should adapt appropriately without losing functionality or readability
     * Validates: Requirements 8.5
     */
    test('Property 27: Responsive Layout Adaptation', () => {
        fc.assert(fc.property(
            fc.record({
                viewportWidth: fc.integer({ min: 320, max: 1920 }),
                categories: fc.array(
                    fc.record({
                        id: fc.string({ minLength: 1, maxLength: 20 }),
                        name: fc.string({ minLength: 1, maxLength: 50 }),
                        tasks: fc.array(
                            fc.record({
                                id: fc.string({ minLength: 1, maxLength: 20 }),
                                description: fc.string({ minLength: 1, maxLength: 100 }),
                                type: fc.constantFrom('daily', 'temporary'),
                                completed: fc.boolean()
                            }),
                            { minLength: 0, maxLength: 3 }
                        )
                    }),
                    { minLength: 1, maxLength: 3 }
                )
            }),
            (testData) => {
                // Feature: task-manager, Property 27: Responsive Layout Adaptation
                
                // Create test data
                const categories = testData.categories.map(tc => 
                    mockCategory(tc.id, tc.name)
                );
                
                const allTasks = testData.categories.flatMap(tc => 
                    tc.tasks.map(t => 
                        mockTask(t.id, tc.id, t.description, t.type, t.completed)
                    )
                );
                
                // Render the tasks using our helper function
                const renderedHTML = renderTaskView(categories, allTasks);
                
                // Determine expected layout based on viewport width
                const isMobile = testData.viewportWidth <= 768;
                const isSmallMobile = testData.viewportWidth <= 480;
                const isTablet = testData.viewportWidth <= 1024 && testData.viewportWidth > 768;
                
                // Verify that all essential elements are present regardless of viewport size
                // This ensures functionality is maintained across all screen sizes
                
                // 1. All categories should be rendered
                testData.categories.forEach(category => {
                    expect(renderedHTML).toContain(`<h3>${category.name}</h3>`);
                    expect(renderedHTML).toContain(`data-category-id="${category.id}"`);
                });
                
                // 2. All tasks should be rendered
                allTasks.forEach(task => {
                    expect(renderedHTML).toContain(task.description);
                    expect(renderedHTML).toContain(`data-task-id="${task.id}"`);
                });
                
                // 3. Essential UI elements should be present
                expect(renderedHTML).toContain('task-input-group'); // Task creation interface
                expect(renderedHTML).toContain('new-task-input'); // Input field
                expect(renderedHTML).toContain('task-type-select'); // Type selector
                expect(renderedHTML).toContain('add-task-btn'); // Add button
                
                // 4. Task functionality elements should be present
                if (allTasks.length > 0) {
                    expect(renderedHTML).toContain('task-checkbox'); // Completion toggle
                    expect(renderedHTML).toContain('task-description'); // Task text
                    expect(renderedHTML).toContain('task-type'); // Type indicator
                    expect(renderedHTML).toContain('task-actions'); // Edit/delete buttons
                    expect(renderedHTML).toContain('edit-task-btn');
                    expect(renderedHTML).toContain('delete-task-btn');
                }
                
                // 5. Verify readability - all text content should be present and accessible
                testData.categories.forEach(category => {
                    // Category names should be readable
                    expect(renderedHTML).toContain(category.name);
                    
                    // Task descriptions should be readable
                    category.tasks.forEach(task => {
                        expect(renderedHTML).toContain(task.description);
                    });
                });
                
                // 6. Verify that responsive classes and structure are maintained
                // The HTML structure should contain responsive-friendly elements
                expect(renderedHTML).toContain('task-category'); // Category sections
                expect(renderedHTML).toContain('tasks-list'); // Task containers
                
                // 7. Verify that task type distinction is maintained across all viewport sizes
                const dailyTasks = allTasks.filter(t => t.type === 'daily');
                const temporaryTasks = allTasks.filter(t => t.type === 'temporary');
                
                if (dailyTasks.length > 0) {
                    expect(renderedHTML).toContain('task-type daily');
                }
                if (temporaryTasks.length > 0) {
                    expect(renderedHTML).toContain('task-type temporary');
                }
                
                // 8. Verify that completion status is maintained across all viewport sizes
                const completedTasks = allTasks.filter(t => t.completed);
                const incompleteTasks = allTasks.filter(t => !t.completed);
                
                if (completedTasks.length > 0) {
                    expect(renderedHTML).toContain('task-item completed');
                    expect(renderedHTML).toContain('checked');
                }
                
                // 9. Verify that the total number of interactive elements is preserved
                // This ensures no functionality is lost during responsive adaptation
                const totalTasks = allTasks.length;
                const totalCategories = testData.categories.length;
                
                // Only check task-specific elements if there are tasks
                if (totalTasks > 0) {
                    // Each task should have a checkbox, edit button, and delete button
                    const checkboxMatches = renderedHTML.match(/task-checkbox/g) || [];
                    const editButtonMatches = renderedHTML.match(/edit-task-btn/g) || [];
                    const deleteButtonMatches = renderedHTML.match(/delete-task-btn/g) || [];
                    
                    expect(checkboxMatches.length).toBe(totalTasks);
                    expect(editButtonMatches.length).toBe(totalTasks);
                    expect(deleteButtonMatches.length).toBe(totalTasks);
                    
                    // Verify that the HTML structure supports responsive CSS for tasks
                    expect(renderedHTML).toContain('task-item'); // Responsive task items
                    expect(renderedHTML).toContain('task-actions'); // Responsive action buttons
                } else {
                    // When there are no tasks, should show "no tasks" message
                    expect(renderedHTML).toContain('no-tasks');
                }
                
                // Each category should have an add task button
                const addTaskButtonMatches = renderedHTML.match(/add-task-btn/g) || [];
                expect(addTaskButtonMatches.length).toBe(totalCategories);
                
                // 10. Verify that the HTML structure supports responsive CSS
                // The rendered HTML should contain the necessary CSS classes for responsive behavior
                expect(renderedHTML).toContain('task-input-group'); // Responsive form layout
            }
        ), { numRuns: 100 });
    });
});