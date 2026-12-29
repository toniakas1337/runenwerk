// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const SPARK_GOLD = "--rw-gold-rgb";
const SPARK_LIMIT = 420;
const SPARK_FRAME_MS = 16.7;
const SPARK_DRAG = 0.94;
const FULL_TURN = Math.PI * 2;

const sparkField = { canvas: null, pen: null, core: "", sparks: [], isRunning: false, last: 0 };

function readRgb(name) {
    return getComputedStyle(document.documentElement).getPropertyValue(name).trim().split(/\s+/).join(",");
}

function sparkRgb(color) {
    return color.startsWith("--") ? readRgb(color) : color;
}

function fitSparkCanvas() {
    sparkField.canvas.width = window.innerWidth;
    sparkField.canvas.height = window.innerHeight;
}

function setUpSparkCanvas() {
    if (sparkField.canvas) return;
    sparkField.canvas = build("canvas", "sparks");
    sparkField.canvas.setAttribute("aria-hidden", "true");
    sparkField.pen = sparkField.canvas.getContext("2d");
    sparkField.core = readRgb("--rw-spark-rgb");
    document.body.append(sparkField.canvas);
    fitSparkCanvas();
    window.addEventListener("resize", fitSparkCanvas);
}

function paintSpark(spark, step) {
    const { pen } = sparkField;
    const drag = SPARK_DRAG ** step;
    spark.age += step * SPARK_FRAME_MS;
    spark.vx *= drag;
    spark.vy = spark.vy * drag + spark.weight * step;
    spark.x += spark.vx * step;
    spark.y += spark.vy * step;
    const strength = Math.max(0, 1 - spark.age / spark.life);
    pen.fillStyle = `rgba(${spark.color},${strength * 0.16})`;
    pen.beginPath();
    pen.arc(spark.x, spark.y, spark.size * 4.5, 0, FULL_TURN);
    pen.fill();
    pen.fillStyle = `rgba(${sparkField.core},${strength})`;
    pen.beginPath();
    pen.arc(spark.x, spark.y, spark.size * (0.5 + strength * 0.5), 0, FULL_TURN);
    pen.fill();
}

function paintSparks(now) {
    const { canvas, pen } = sparkField;
    const step = Math.min(40, now - sparkField.last) / SPARK_FRAME_MS;
    sparkField.last = now;
    sparkField.sparks = sparkField.sparks.filter((spark) => spark.age < spark.life);
    pen.clearRect(0, 0, canvas.width, canvas.height);
    pen.globalCompositeOperation = "lighter";
    for (const spark of sparkField.sparks) paintSpark(spark, step);
    sparkField.isRunning = sparkField.sparks.length > 0;
    if (sparkField.isRunning) requestAnimationFrame(paintSparks);
}

function startSparks() {
    if (sparkField.isRunning) return;
    sparkField.isRunning = true;
    sparkField.last = performance.now();
    requestAnimationFrame(paintSparks);
}

function throwSpark(x, y, speed, color, life, weight) {
    if (sparkField.sparks.length >= SPARK_LIMIT) return;
    const scale = unit();
    const heading = Math.random() * FULL_TURN;
    const pace = speed * (0.25 + Math.random()) * scale;
    sparkField.sparks.push({
        x,
        y,
        vx: Math.cos(heading) * pace,
        vy: Math.sin(heading) * pace,
        weight: weight * scale,
        age: 0,
        life: life * (0.5 + Math.random()),
        size: (0.7 + Math.random() * 1.3) * scale,
        color,
    });
}

function sparkBurst(x, y, options = {}) {
    if (isReducedMotion) return;
    const { count = 18, force = 1, color = SPARK_GOLD } = options;
    const rgb = sparkRgb(color);
    setUpSparkCanvas();
    for (let i = 0; i < count; i += 1) throwSpark(x, y, 4.2 * force, rgb, 620, 0.05);
    startSparks();
}

function sparkTrail(x, y, color = SPARK_GOLD) {
    if (isReducedMotion) return;
    setUpSparkCanvas();
    throwSpark(x, y, 0.9, sparkRgb(color), 520, 0.03);
    throwSpark(x, y, 0.5, sparkRgb(SPARK_GOLD), 380, 0.03);
    startSparks();
}

function houseColor() {
    return readRgb("--rw-house-rgb");
}

function clearSparks() {
    sparkField.sparks = [];
    if (sparkField.canvas) sparkField.pen.clearRect(0, 0, sparkField.canvas.width, sparkField.canvas.height);
}
