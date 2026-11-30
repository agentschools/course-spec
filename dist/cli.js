#!/usr/bin/env node
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { COURSE_FILE, lintCourse } from "./lint.js";
const usage = "Usage: course-spec lint [path]\n\nChecks the course at path (a directory, or a single-file course's Markdown file) against the spec. Defaults to the current directory.";
/** Reads the files lintCourse looks at: COURSE.md and exercises/*.md. */
function readCourse(path) {
    if (statSync(path).isFile()) {
        // A single-file course can have any filename at its URL.
        return { singleFile: true, files: { [COURSE_FILE]: readFileSync(path, "utf8") } };
    }
    const files = {};
    const course = join(path, COURSE_FILE);
    try {
        files[COURSE_FILE] = readFileSync(course, "utf8");
    }
    catch {
        // lintCourse reports the missing file.
    }
    try {
        for (const entry of readdirSync(join(path, "exercises"), { withFileTypes: true })) {
            if (entry.isFile() && entry.name.endsWith(".md")) {
                files[`exercises/${entry.name}`] = readFileSync(join(path, "exercises", entry.name), "utf8");
            }
        }
    }
    catch {
        // No exercises/ directory: a single-file course.
    }
    return { singleFile: false, files };
}
function main(args) {
    const [command, path = ".", ...rest] = args;
    if (command !== "lint" || rest.length > 0) {
        console.error(usage);
        return 2;
    }
    let course;
    try {
        course = readCourse(path);
    }
    catch {
        console.error(`${path}: no such file or directory`);
        return 2;
    }
    const display = (file) => {
        const full = course.singleFile ? path : join(path, file);
        const shown = relative(".", full);
        return shown.startsWith("..") ? resolve(full) : shown;
    };
    const problems = lintCourse(course.files);
    for (const { file, line, rule, message } of problems) {
        console.log(`${display(file)}:${line}: ${message} (${rule})`);
    }
    if (problems.length > 0) {
        console.log(`\n${problems.length} ${problems.length === 1 ? "problem" : "problems"} found.`);
        return 1;
    }
    const count = Object.keys(course.files).length;
    console.log(`No problems found in ${count} ${count === 1 ? "file" : "files"}.`);
    return 0;
}
process.exitCode = main(process.argv.slice(2));
