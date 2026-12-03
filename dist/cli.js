#!/usr/bin/env node
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { basename, dirname, join, relative, resolve } from "node:path";
import { COURSE_FILE, lintCourse, lintCourses } from "./lint.js";
import { isVideoPath } from "./rules.js";
const usage = "Usage: course-spec lint [path]\n\nChecks every course in path (a directory, or a single-file course's Markdown file) against the spec. Defaults to the current directory.";
/** Whether lintCourses looks at a path: every COURSE.md, exercises/*.md, transcript, and video. */
function isCourseFile(path) {
    return basename(path) === COURSE_FILE || (path.endsWith(".md") && basename(dirname(path)) === "exercises") || path.endsWith(".vtt") || isVideoPath(path);
}
/** A file's contents for lintCourses. Videos are checked by name only, so they aren't read. */
function readCourseFile(path) {
    return isVideoPath(path) ? "" : readFileSync(path, "utf8");
}
/**
 * The paths of course files in dir, relative to it. In a git repo, these are
 * the files git doesn't ignore, so build output doesn't count. Otherwise,
 * every file outside node_modules and dot-directories.
 */
function coursePaths(dir) {
    let paths;
    try {
        const output = execFileSync("git", ["ls-files", "-z", "--cached", "--others", "--exclude-standard"], { cwd: dir, encoding: "utf8", stdio: "pipe" });
        paths = output.split("\0").filter((path) => path && existsSync(join(dir, path)));
    }
    catch {
        paths = walk(dir, "");
    }
    return paths.filter(isCourseFile);
}
function walk(root, dir) {
    return readdirSync(join(root, dir), { withFileTypes: true }).flatMap((entry) => {
        const path = dir ? `${dir}/${entry.name}` : entry.name;
        if (entry.isDirectory())
            return entry.name === "node_modules" || entry.name.startsWith(".") ? [] : walk(root, path);
        return entry.isFile() ? [path] : [];
    });
}
function main(args) {
    const [command, path = ".", ...rest] = args;
    if (command !== "lint" || rest.length > 0) {
        console.error(usage);
        return 2;
    }
    let files;
    let singleFile = false;
    try {
        if (statSync(path).isFile()) {
            // A single-file course can have any filename at its URL.
            singleFile = true;
            files = { [COURSE_FILE]: readFileSync(path, "utf8") };
        }
        else {
            files = Object.fromEntries(coursePaths(path).map((file) => [file, readCourseFile(join(path, file))]));
        }
    }
    catch {
        console.error(`${path}: no such file or directory`);
        return 2;
    }
    const display = (file) => {
        const full = singleFile ? path : join(path, file);
        const shown = relative(".", full);
        return shown.startsWith("..") ? resolve(full) : shown;
    };
    const problems = singleFile ? lintCourse(files) : lintCourses(files);
    for (const { file, line, rule, message } of problems) {
        console.log(`${display(file)}:${line}: ${message} (${rule})`);
    }
    if (problems.length > 0) {
        console.log(`\n${problems.length} ${problems.length === 1 ? "problem" : "problems"} found.`);
        return 1;
    }
    const count = Object.keys(files).length;
    const courses = Object.keys(files).filter((file) => basename(file) === COURSE_FILE).length;
    const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;
    console.log(`No problems found in ${courses > 1 ? `${plural(courses, "course")}, ` : ""}${plural(count, "file")}.`);
    return 0;
}
process.exitCode = main(process.argv.slice(2));
