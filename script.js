let processes = [];
let processCount = 0;

const tableBody = document.getElementById("table-body");
const addBtn = document.getElementById("add-process");
const startBtn = document.getElementById("start");
const resetBtn = document.getElementById("reset");
const quantumInput = document.getElementById("quantum");
const quantumLabel = document.querySelector(".quantum-label");
const quantumField = document.querySelector(".quantum-input");
const priorityLabel = document.querySelector(".priority-order-label");
const prioritySelect = document.querySelector(".priority-order-select");

document.getElementById("algorithm").addEventListener("change", (e) => {
  const algo = e.target.value;

  quantumLabel.style.display = algo === "rr" ? "inline" : "none";
  quantumField.style.display = algo === "rr" ? "inline" : "none";

  const isPriority = algo === "priority" || algo === "priority-pre";
  priorityLabel.style.display = isPriority ? "inline" : "none";
  prioritySelect.style.display = isPriority ? "inline" : "none";
});

addBtn.addEventListener("click", () => {
  const row = document.createElement("tr");
  const pid = `P${processCount + 1}`;
  row.innerHTML = `
    <td>${pid}</td>
    <td><input type="number" min="0" value="0" class="arrival"/></td>
    <td><input type="number" min="1" value="1" class="burst"/></td>
    <td><input type="number" min="1" value="1" class="priority"/></td>
    <td><button onclick="deleteRow(this)">Delete</button></td>
  `;
  tableBody.appendChild(row);
  processCount++;
});

function deleteRow(btn) {
  btn.parentElement.parentElement.remove();
}

resetBtn.addEventListener("click", () => {
  processes = [];
  processCount = 0;
  tableBody.innerHTML = "";
  document.getElementById("chart-bar").innerHTML = "";
  document.getElementById("explanation-box").innerText = "Click 'Start Simulation' to begin.";
  document.getElementById("avg-wait").innerText = "Average Waiting Time: --";
  document.getElementById("avg-turnaround").innerText = "Average Turnaround Time: --";
});

startBtn.addEventListener("click", () => {
  processes = [];

  const rows = tableBody.querySelectorAll("tr");
  rows.forEach((row, index) => {
    const arrival = parseInt(row.querySelector(".arrival").value);
    const burst = parseInt(row.querySelector(".burst").value);
    const priority = parseInt(row.querySelector(".priority").value);

    processes.push({
      pid: `P${index + 1}`,
      arrival,
      burst,
      remaining: burst,
      priority,
      completed: false
    });
  });

  const selectedAlgo = document.getElementById("algorithm").value;

  switch (selectedAlgo) {
    case "fcfs":
      simulateFCFS();
      break;
    case "sjf":
      simulateSJF(false);
      break;
    case "sjf-pre":
      simulateSJF(true);
      break;
    case "rr":
      const quantum = parseInt(quantumInput.value);
      simulateRR(quantum);
      break;
    case "priority":
      simulatePriority(false);
      break;
    case "priority-pre":
      simulatePriority(true);
      break;
  }
});

function simulateFCFS() {
  processes.sort((a, b) => a.arrival - b.arrival);
  let time = 0, chart = [], totalWait = 0, totalTurnaround = 0;

  processes.forEach(p => {
    if (time < p.arrival) time = p.arrival;
    const start = time, end = start + p.burst;
    chart.push({ pid: p.pid, start, end });
    time = end;
    totalWait += start - p.arrival;
    totalTurnaround += end - p.arrival;
  });

  renderChart(chart);
  displayStats(totalWait, totalTurnaround, processes.length);
  explainChart(chart, "FCFS: First Come First Serve scheduling executed.");
}

function simulateSJF(preemptive) {
  let time = 0, completed = 0, chart = [], totalWait = 0, totalTurnaround = 0;
  const readyQueue = [];

  while (completed < processes.length) {
    processes.forEach(p => {
      if (p.arrival <= time && !p.completed && !readyQueue.includes(p)) {
        readyQueue.push(p);
      }
    });

    if (readyQueue.length > 0) {
      readyQueue.sort((a, b) =>
        preemptive ? a.remaining - b.remaining : a.burst - b.burst
      );

      const p = readyQueue[0];
      const start = time;

      if (preemptive) {
        p.remaining--;
        chart.push({ pid: p.pid, start, end: time + 1 });
        time++;
        if (p.remaining === 0) {
          p.completed = true;
          completed++;
          const turnaround = time - p.arrival;
          totalTurnaround += turnaround;
          totalWait += turnaround - p.burst;
          readyQueue.shift();
        }
      } else {
        const end = start + p.burst;
        chart.push({ pid: p.pid, start, end });
        time = end;
        p.completed = true;
        completed++;
        totalTurnaround += end - p.arrival;
        totalWait += start - p.arrival;
        readyQueue.shift();
      }
    } else {
      time++;
    }
  }

  renderChart(chart);
  displayStats(totalWait, totalTurnaround, processes.length);
  explainChart(chart, preemptive ? "Preemptive SJF: Shortest Remaining Time First." : "Non-preemptive SJF: Shortest Job First.");
}

function simulateRR(quantum) {
  let time = 0, chart = [], readyQueue = [], totalWait = 0, totalTurnaround = 0, completed = 0;

  processes.sort((a, b) => a.arrival - b.arrival);
  let queue = [...processes], index = 0;

  while (completed < processes.length) {
    while (index < queue.length && queue[index].arrival <= time) {
      readyQueue.push(queue[index]);
      index++;
    }

    if (readyQueue.length === 0) {
      time++;
      continue;
    }

    const p = readyQueue.shift();
    const execTime = Math.min(p.remaining, quantum);
    const start = time, end = time + execTime;
    chart.push({ pid: p.pid, start, end });
    p.remaining -= execTime;
    time = end;

    while (index < queue.length && queue[index].arrival <= time) {
      readyQueue.push(queue[index]);
      index++;
    }

    if (p.remaining === 0) {
      completed++;
      const turnaround = time - p.arrival;
      totalTurnaround += turnaround;
      totalWait += turnaround - p.burst;
    } else {
      readyQueue.push(p);
    }
  }

  renderChart(chart);
  displayStats(totalWait, totalTurnaround, processes.length);
  explainChart(chart, `Round Robin with Quantum ${quantum}.`);
}

function simulatePriority(preemptive) {
  let time = 0, completed = 0, chart = [], totalWait = 0, totalTurnaround = 0;
  const order = document.getElementById("priority-order").value;

  while (completed < processes.length) {
    const ready = processes.filter(p => p.arrival <= time && !p.completed);

    if (ready.length === 0) {
      time++;
      continue;
    }

    ready.sort((a, b) => {
      return order === "low" ? a.priority - b.priority : b.priority - a.priority;
    });

    const p = ready[0];
    const start = time;

    if (preemptive) {
      p.remaining--;
      chart.push({ pid: p.pid, start, end: time + 1 });
      time++;
      if (p.remaining === 0) {
        p.completed = true;
        completed++;
        const turnaround = time - p.arrival;
        totalTurnaround += turnaround;
        totalWait += turnaround - p.burst;
      }
    } else {
      const end = start + p.burst;
      chart.push({ pid: p.pid, start, end });
      time = end;
      p.completed = true;
      completed++;
      totalTurnaround += end - p.arrival;
      totalWait += start - p.arrival;
    }
  }

  renderChart(chart);
  displayStats(totalWait, totalTurnaround, processes.length);
  explainChart(chart, preemptive
    ? `Preemptive Priority Scheduling (${order === "low" ? "Lower number = higher priority" : "Higher number = higher priority"})`
    : `Non-Preemptive Priority Scheduling (${order === "low" ? "Lower number = higher priority" : "Higher number = higher priority"})`);
}

// Render Gantt chart
function renderChart(chart) {
  const bar = document.getElementById("chart-bar");
  const scale = document.getElementById("time-scale");
  bar.innerHTML = "";
  scale.innerHTML = "";

  chart.forEach(block => {
    const div = document.createElement("div");
    div.className = "chart-block";
    div.innerText = `${block.pid} (${block.start}→${block.end})`;
    bar.appendChild(div);

    // Add time markers
    const timeDiv = document.createElement("div");
    timeDiv.innerText = block.start;
    timeDiv.style.minWidth = "60px";
    scale.appendChild(timeDiv);
  });

  // Add the final time
  const last = chart[chart.length - 1];
  const finalTime = document.createElement("div");
  finalTime.innerText = last.end;
  finalTime.style.minWidth = "60px";
  scale.appendChild(finalTime);
}


// Show Stats
function displayStats(totalWait, totalTurnaround, count) {
  document.getElementById("avg-wait").innerText = `Average Waiting Time: ${(totalWait / count).toFixed(2)}`;
  document.getElementById("avg-turnaround").innerText = `Average Turnaround Time: ${(totalTurnaround / count).toFixed(2)}`;
}

// Explain Steps
function explainChart(chart, message) {
  const box = document.getElementById("explanation-box");
  let explanation = `${message}\n\nSteps:\n`;
  chart.forEach(c => {
    explanation += `${c.pid} executed from ${c.start} to ${c.end}\n`;
  });
  box.innerText = explanation;
}
