const _assignmentGrades = new WeakMap();

/**
 * Assignment Class
 * Manages assignment data and grading logic.
 */
class Assignment {
    constructor(assignmentName) {
        this.assignmentName = assignmentName;
        this.status = 'released';
        _assignmentGrades.set(this, null);
    }

    /**
     * Sets the grade and updates the status to 'pass' (grade > 50) or 'fail' (grade <= 50).
     * @param {number} grade - The numerical grade (0-100).
     */
    setGrade(grade) {
        if (typeof grade !== 'number' || grade < 0 || grade > 100) {
            return;
        }

        _assignmentGrades.set(this, grade);
        const passThreshold = 50;

        if (grade > passThreshold) {
            this.status = 'pass';
        } else {
            this.status = 'fail';
        }
    }

    /**
     * Returns the private grade (used internally for calculations).
     * @returns {number|null} The grade, or null if not set.
     */
    getGrade() {
        return _assignmentGrades.get(this);
    }
}

// --- Observer Pattern Implementation ---

/**
 * Observer Class
 * The Observer that receives and prints notifications when a student's status changes.
 */
class Observer {
    /**
     * Prints a notification about a student's assignment status change.
     * @param {Student} student - The student object.
     * @param {string} assignmentName - The name of the assignment.
     * @param {string} status - The new status.
     */
    notify(student, assignmentName, status) {
        let notificationMessage;

        // Customize output to match required example format
        if (status === 'pass' || status === 'fail') {
            notificationMessage = `Observer → ${student.fullName} has ${status} ${assignmentName}`;
        } else if (status === 'working' || status === 'submitted') {
            notificationMessage = `Observer → ${student.fullName} is ${status} on ${assignmentName}.`;
        } else if (status === 'final reminder') {
            // Note: Removed the extra newline from the previous version's reminder message
            notificationMessage = `Observer → ${student.fullName}, FINAL REMINDER for ${assignmentName}.`;
        } else {
            notificationMessage = `Observer → ${student.fullName}, ${assignmentName} has been ${status}.`;
        }

        console.log(notificationMessage);
    }
}

/**
 * Student Class
 * Manages student data and assignment statuses. Acts as the Subject/Publisher.
 */
class Student {
    constructor(fullName, email, observer) {
        this._fullName = fullName;
        this._email = email;
        this.assignmentStatuses = []; // Array of Assignment objects
        this.overallGrade = null;
        this.observer = observer;
        // Stores resolvers to interrupt the startWorking promise (for reminders)
        this.workingPromiseResolver = {};
    }

    // --- Getters and Setters ---
    get fullName() { return this._fullName; }
    get email() { return this._email; }

    setFullName(name) {
        this._fullName = name;
    }

    setEmail(email) {
        this._email = email;
    }

    /**
     * Finds an assignment object by name.
     * @private
     */
    _findAssignment(assignmentName) {
        return this.assignmentStatuses.find(a => a.assignmentName === assignmentName);
    }

    /**
     * Updates an assignment's status, optionally grading it.
     * @param {string} assignmentName - The name of the assignment.
     * @param {string|number} statusOrGrade - The new status string or a numerical grade.
     */
    updateAssignmentStatus(assignmentName, statusOrGrade) {
        let assignment = this._findAssignment(assignmentName);

        if (!assignment) {
            // Assignment does not exist, so add it with 'released' status
            assignment = new Assignment(assignmentName);
            this.assignmentStatuses.push(assignment);
            // Ensure status is 'released' before notifying
            assignment.status = 'released'; 
        }

        if (typeof statusOrGrade === 'number') {
            // If a number is passed, set the grade
            assignment.setGrade(statusOrGrade);
        } else if (typeof statusOrGrade === 'string') {
            // If a string is passed, update the status
            assignment.status = statusOrGrade;
        }

        // Notify the observer of the status change
        this.observer.notify(this, assignmentName, assignment.status);

        // Recalculate overall grade after any status/grade change
        this.overallGrade = this.getGrade();
    }

    /**
     * Gets the status of a specific assignment.
     * @param {string} assignmentName - The name of the assignment.
     * @returns {string} The status string or "Hasn't been assigned".
     */
    getAssignmentStatus(assignmentName) {
        const assignment = this._findAssignment(assignmentName);
        if (assignment) {
            return assignment.status;
        }
        return "Hasn't been assigned";
    }

    /**
     * Starts working on an assignment asynchronously. Waits 500ms before submitting
     * unless interrupted by a reminder.
     * @param {string} assignmentName - The name of the assignment.
     */
    async startWorking(assignmentName) {
        const assignment = this._findAssignment(assignmentName);
        if (!assignment || assignment.getGrade() !== null || assignment.status === 'submitted') return;

        // Set status to "working" and notify
        this.updateAssignmentStatus(assignmentName, 'working');

        // Create a promise that can be externally resolved (interrupted)
        const workingPromise = new Promise(resolve => {
            this.workingPromiseResolver[assignmentName] = resolve;
        });

        // Create a timeout promise for 500ms
        const timeoutPromise = new Promise(resolve => {
            setTimeout(resolve, 500);
        });

        // Wait for either the timeout (natural submission) or the external resolve (reminder)
        await Promise.race([timeoutPromise, workingPromise]);

        // Only submit if the assignment hasn't already been submitted/graded (e.g., by a reminder/previous work)
        if (assignment.status === 'working' || assignment.status === 'final reminder') {
            this.submitAssignment(assignmentName);
        }

        // Clean up the resolver
        delete this.workingPromiseResolver[assignmentName];
    }

    /**
     * Submits the assignment, sets the status, and simulates grading after 500ms.
     * @param {string} assignmentName - The name of the assignment.
     */
    submitAssignment(assignmentName) {
        const assignment = this._findAssignment(assignmentName);
        if (!assignment || assignment.getGrade() !== null || assignment.status === 'submitted') return;

        // Change status to "submitted" and notify
        this.updateAssignmentStatus(assignmentName, 'submitted');

        // Simulate asynchronous grading
        setTimeout(() => {
            // Generate a random grade from 0 to 100
            const randomGrade = Math.floor(Math.random() * 101);
            // This calls setGrade() which updates status to 'pass' or 'fail'
            this.updateAssignmentStatus(assignmentName, randomGrade);
        }, 500);
    }

    /**
     * Calculates and returns the average grade of all graded assignments.
     * @returns {number|null} The overall average grade or null if no grades are set.
     */
    getGrade() {
        const gradedAssignments = this.assignmentStatuses.filter(a => a.getGrade() !== null);

        if (gradedAssignments.length === 0) {
            return null;
        }

        const totalGrade = gradedAssignments.reduce((sum, a) => sum + a.getGrade(), 0);
        const averageGrade = totalGrade / gradedAssignments.length;

        return parseFloat(averageGrade.toFixed(2));
    }

    /**
     * Interruption method called by sendReminder to force early submission.
     * @param {string} assignmentName - The name of the assignment.
     */
    interruptWorking(assignmentName) {
        if (this.workingPromiseResolver[assignmentName]) {
            // Resolve the working promise, causing startWorking to move immediately to submitAssignment
            this.workingPromiseResolver[assignmentName]();
        }
    }
}

/**
 * ClassList Class
 * Manages the collection of students and assignment coordination.
 */
class ClassList {
    constructor(observer) {
        this.students = []; // Array to maintain all students
        this.observer = observer;
    }

    /**
     * Adds a new student to the class list and prints a notification.
     * @param {Student} student - The student object to add.
     */
    addStudent(student) {
        if (!this.students.includes(student)) {
            this.students.push(student);
            console.log(`${student.fullName} has been added to the classlist.`);
        }
    }

    /**
     * Removes a student by their full name.
     * @param {string} fullName - The full name of the student to remove.
     */
    removeStudent(fullName) {
        this.students = this.students.filter(s => s.fullName !== fullName);
    }

    /**
     * Finds a student by their full name.
     * @param {string} fullName - The full name of the student.
     * @returns {Student|undefined} The student object or undefined.
     */
    findStudentByName(fullName) {
        return this.students.find(s => s.fullName === fullName);
    }

    /**
     * Finds students who have not yet submitted a specific assignment.
     * @param {string} assignmentName - The name of the assignment.
     * @returns {string[]} An array of student names.
     */
    findOutstandingAssignments(assignmentName) {
        const outstandingNames = this.students
            .filter(student => {
                const assignment = student._findAssignment(assignmentName);
                if (!assignment) return false;

                const status = assignment.status.toLowerCase();
                // Outstanding if status is 'released', 'working', or 'final reminder'
                return status === 'released' || status === 'working' || status === 'final reminder';
            })
            .map(s => s.fullName);

        if (outstandingNames.length > 0) {
            return outstandingNames;
        }

        // Fallback: If no assignment is submitted, return list of student names who have *any*
        // assignment that is 'released' but not yet submitted.
        return this.students
            .filter(student =>
                student.assignmentStatuses.some(a => a.status === 'released')
            )
            .map(s => s.fullName);
    }

    /**
     * Parallel Assignment Release
     * Releases multiple assignments concurrently using **Promise.all()**.
     * @param {string[]} assignmentNames - An array of assignment names.
     * @returns {Promise<void>}
     */
    releaseAssignmentsParallel(assignmentNames) {
        const releasePromises = [];

        for (const name of assignmentNames) {
            for (const student of this.students) {
                // Use Promise wrapper to track concurrency for Promise.all
                releasePromises.push(new Promise(resolve => {
                    // Use a short delay to simulate an asynchronous release process
                    setTimeout(() => {
                        student.updateAssignmentStatus(name, 'released');
                        resolve();
                    }, 0); 
                }));
            }
        }

        return Promise.all(releasePromises);
    }

    /**
     * Assignment Reminders
     * Sends a reminder, updates the status to 'final reminder', and forces immediate submission.
     * @param {string} assignmentName - The name of the assignment.
     */
    sendReminder(assignmentName) {
        // Find students who haven't submitted (status is 'released' or 'working')
        const studentsToRemind = this.students.filter(student => {
            const assignment = student._findAssignment(assignmentName);
            return assignment && (assignment.status === 'released' || assignment.status === 'working');
        });

        for (const student of studentsToRemind) {
            // 1. Update status to 'final reminder' (triggers Observer notification)
            student.updateAssignmentStatus(assignmentName, 'final reminder');

            // 2. Cause assignment to be submitted immediately (interrupts startWorking)
            student.interruptWorking(assignmentName);
        }
    }
}
