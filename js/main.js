const colors = {
    men: '#1f77b4',
    women: '#ff7f0e',
    cutoff: '#d62728',
    ink: '#333',
    muted: '#777',
    grid: '#eee',
    area: '#e6e6e6',
    areaStroke: '#999',
    areaHover: '#d0d0d0',
    selected: '#9ecae1',
    selectedStroke: '#2171b5'
}

const gridMinutes = []
for (let minute = 840; minute <= 1920; minute = minute + 5) {
    gridMinutes.push(minute)
}

const cutoff = 1800
const hourTicks = [14, 16, 18, 20, 22, 24, 26, 28, 30, 32]
const mileTicks = [0, 20, 40, 60, 80, 100]

let allData = null
let selectedYear = 2024
let timer = null
let updateScrubber = null

const tooltip = document.getElementById('tooltip')

function formatTime(minutes) {
    if (minutes == null) {
        return '—'
    }

    let hours = Math.floor(minutes / 60)
    let mins = Math.round(minutes % 60)

    if (mins === 60) {
        mins = 0
        hours = hours + 1
    }

    if (mins < 10) {
        return hours + ':0' + mins
    }

    return hours + ':' + mins
}

function formatPct(value) {
    if (value == null) {
        return '—'
    }
    return value.toFixed(1) + '%'
}

function ordinal(n) {
    if (n == null) {
        return ''
    }

    const lastTwo = n % 100
    if (lastTwo >= 11 && lastTwo <= 13) {
        return n + 'th'
    }

    const lastDigit = n % 10
    if (lastDigit === 1) {
        return n + 'st'
    }
    if (lastDigit === 2) {
        return n + 'nd'
    }
    if (lastDigit === 3) {
        return n + 'rd'
    }

    return n + 'th'
}

function genderColor(gender) {
    if (gender === 'F') {
        return colors.women
    }
    return colors.men
}

function showTooltip(html, event) {
    tooltip.innerHTML = html
    tooltip.style.display = 'block'
    tooltip.style.left = (event.pageX + 12) + 'px'
    tooltip.style.top = (event.pageY + 12) + 'px'
}

function hideTooltip() {
    tooltip.style.display = 'none'
}

function chartWidth(id) {
    const element = document.querySelector(id)
    const width = element.clientWidth
    if (width < 280) {
        return 280
    }
    return width
}

function ridgeTooltip(d) {
    let html = '<b>' + d.year + '</b><br>'
    html = html + d.n + ' finishers · ' + formatPct(d.dnfPct) + ' DNF<br>'
    html = html + 'median ' + formatTime(d.median) + '<br>'
    html = html + 'winner ' + d.winner + ', ' + formatTime(d.winnerTime) + '<br>'
    html = html + 'click to open this year below'
    return html
}

function highlightRidge(hoverYear) {
    const areas = document.querySelectorAll('#ridge-chart .area')
    for (let i = 0; i < areas.length; i++) {
        const area = areas[i]
        const year = Number(area.getAttribute('data-year'))

        if (year === selectedYear) {
            area.setAttribute('fill', colors.selected)
            area.setAttribute('stroke', colors.selectedStroke)
        } else if (year === hoverYear) {
            area.setAttribute('fill', colors.areaHover)
            area.setAttribute('stroke', colors.areaStroke)
        } else {
            area.setAttribute('fill', colors.area)
            area.setAttribute('stroke', colors.areaStroke)
        }
    }

    const labels = document.querySelectorAll('#ridge-chart .label')
    for (let i = 0; i < labels.length; i++) {
        const label = labels[i]
        const year = Number(label.getAttribute('data-year'))
        const yearText = label.querySelector('.year-label')
        const medianDot = label.querySelector('.median-dot')
        const rowText = label.querySelector('.row-label')

        if (year === selectedYear) {
            yearText.setAttribute('fill', colors.selectedStroke)
            yearText.setAttribute('font-weight', '700')
            medianDot.setAttribute('fill', colors.selectedStroke)
            rowText.setAttribute('fill', colors.selectedStroke)
        } else {
            yearText.setAttribute('fill', colors.ink)
            yearText.setAttribute('font-weight', '400')
            medianDot.setAttribute('fill', colors.ink)
            rowText.setAttribute('fill', colors.muted)
        }
    }
}

function drawRidge() {
    const rows = allData.fin.ridgeline
    const width = chartWidth('#ridge-chart')
    const rowHeight = 50
    const marginTop = 30
    const marginRight = 130
    const marginBottom = 40
    const marginLeft = 55
    const height = marginTop + rows.length * rowHeight + marginBottom

    const chart = d3.select('#ridge-chart')
    chart.html('')

    const svg = chart.append('svg')
    svg.attr('width', width)
    svg.attr('height', height)

    const x = d3.scaleLinear()
    x.domain([840, 1920])
    x.range([marginLeft, width - marginRight])

    const g = svg.append('g')

    for (let i = 0; i < hourTicks.length; i++) {
        const hour = hourTicks[i]
        const xPosition = x(hour * 60)

        const gridline = g.append('line')
        gridline.attr('x1', xPosition)
        gridline.attr('x2', xPosition)
        gridline.attr('y1', marginTop - 10)
        gridline.attr('y2', height - marginBottom + 4)
        gridline.attr('class', 'gridline')

        const label = g.append('text')
        label.attr('x', xPosition)
        label.attr('y', height - marginBottom + 22)
        label.attr('text-anchor', 'middle')
        label.attr('class', 'axis')
        label.text(hour + 'h')
    }

    const body = g.append('g')
    const overlay = g.append('g')
    overlay.attr('pointer-events', 'none')

    const cutoffLine = overlay.append('line')
    cutoffLine.attr('x1', x(cutoff))
    cutoffLine.attr('x2', x(cutoff))
    cutoffLine.attr('y1', marginTop - 12)
    cutoffLine.attr('y2', height - marginBottom + 2)
    cutoffLine.attr('stroke', colors.cutoff)
    cutoffLine.attr('stroke-width', 1.4)
    cutoffLine.attr('stroke-dasharray', '5 4')

    const cutoffLabel = overlay.append('text')
    cutoffLabel.attr('x', x(cutoff) + 6)
    cutoffLabel.attr('y', marginTop - 14)
    cutoffLabel.attr('class', 'axis')
    cutoffLabel.attr('fill', colors.cutoff)
    cutoffLabel.text('30:00 cutoff')

    const rowSelection = body.selectAll('.row')
        .data(rows)
    const rowGroups = rowSelection.join('g')
    rowGroups.attr('class', 'row')
    rowGroups.style('cursor', 'pointer')

    rowGroups.each(function (d, i) {
        const base = marginTop + (i + 1) * rowHeight
        const amplitude = rowHeight * 1.5
        const row = d3.select(this)

        let peak = 0
        for (let k = 0; k < d.dens.length; k++) {
            if (d.dens[k] > peak) {
                peak = d.dens[k]
            }
        }
        if (peak === 0) {
            peak = 1
        }

        const hit = row.append('rect')
        hit.attr('x', 0)
        hit.attr('y', base - rowHeight)
        hit.attr('width', width)
        hit.attr('height', rowHeight)
        hit.attr('fill', 'transparent')

        const baseline = row.append('line')
        baseline.attr('x1', x(840))
        baseline.attr('x2', x(1920))
        baseline.attr('y1', base)
        baseline.attr('y2', base)
        baseline.attr('stroke', colors.grid)

        const area = d3.area()
        area.x(function (value, k) { return x(gridMinutes[k]) })
        area.y0(base)
        area.y1(function (value) { return base - (value / peak) * amplitude })
        area.curve(d3.curveLinear)

        const path = row.append('path')
        path.attr('class', 'area')
        path.attr('data-year', d.year)
        path.attr('d', area(d.dens))
        path.attr('stroke-width', 1)
    })

    const labelSelection = overlay.selectAll('.label')
        .data(rows)
    const labels = labelSelection.join('g')
    labels.attr('class', 'label')
    labels.attr('data-year', function (d) { return d.year })

    labels.each(function (d, i) {
        const base = marginTop + (i + 1) * rowHeight
        const label = d3.select(this)

        const yearText = label.append('text')
        yearText.attr('class', 'year-label axis')
        yearText.attr('x', x(840) - 10)
        yearText.attr('y', base - 2)
        yearText.attr('text-anchor', 'end')
        yearText.text(d.year)

        const medianDot = label.append('circle')
        medianDot.attr('class', 'median-dot')
        medianDot.attr('cx', x(d.median))
        medianDot.attr('cy', base - 2)
        medianDot.attr('r', 2.6)
        medianDot.attr('fill', colors.ink)

        let rowText = d.n + ' fin'
        if (d.dnfPct != null) {
            rowText = rowText + ' · ' + Math.round(d.dnfPct) + '% DNF'
        }

        const rowLabel = label.append('text')
        rowLabel.attr('class', 'row-label')
        rowLabel.attr('x', width - marginRight + 12)
        rowLabel.attr('y', base - 4)
        rowLabel.attr('font-size', 12)
        rowLabel.attr('fill', colors.muted)
        rowLabel.text(rowText)
    })

    rowGroups.on('mouseenter', function (event, d) {
        highlightRidge(d.year)
        showTooltip(ridgeTooltip(d), event)
    })

    rowGroups.on('mousemove', function (event, d) {
        showTooltip(ridgeTooltip(d), event)
    })

    rowGroups.on('mouseleave', function () {
        highlightRidge(null)
        hideTooltip()
    })

    rowGroups.on('click', function (event, d) {
        chooseYear(d.year)
    })

    highlightRidge(null)
}

function chooseYear(year) {
    selectedYear = year
    stopPlayback()
    document.getElementById('year-readout').textContent = year
    document.getElementById('scrub').value = 100
    highlightRidge(null)
    drawRace()
}

function runnerTooltip(runner) {
    let html = '<b>' + runner.name + '</b><br>'
    html = html + ordinal(runner.place) + ' · ' + formatTime(runner.finish) + '<br>'

    if (runner.gender === 'F') {
        html = html + 'Women'
    } else {
        html = html + 'Men'
    }

    if (runner.age) {
        html = html + ' · age ' + runner.age
    }

    return html
}

function drawRace() {
    const year = selectedYear
    const yearData = allData.spl.years[String(year)]
    const chart = d3.select('#replay-chart')
    chart.html('')

    if (yearData === undefined) {
        chart.html('<p class="note">No split data for this year.</p>')
        updateScrubber = null
        return
    }

    const width = chartWidth('#replay-chart')
    const height = 432
    const marginTop = 26
    const marginRight = 16
    const marginBottom = 40
    const marginLeft = 42

    const stations = yearData.stations

    const finishers = []
    for (let i = 0; i < yearData.runners.length; i++) {
        const runner = yearData.runners[i]
        if (runner.finish != null && runner.place != null) {
            finishers.push(runner)
        }
    }
    finishers.sort(function (a, b) { return a.place - b.place })

    const runners = []
    for (let i = 0; i < 15 && i < finishers.length; i++) {
        runners.push(finishers[i])
    }

    let maxPlace = 16
    for (let i = 0; i < runners.length; i++) {
        const positions = runners[i].pos
        for (let j = 0; j < positions.length; j++) {
            if (positions[j] != null && positions[j] > maxPlace) {
                maxPlace = positions[j]
            }
        }
    }

    document.getElementById('replay-count').textContent = 'Top 15 · ' + year

    const x = d3.scaleLinear()
    x.domain([0, 100])
    x.range([marginLeft, width - marginRight])

    const y = d3.scaleLinear()
    y.domain([1, maxPlace])
    y.range([marginTop, height - marginBottom])

    const svg = chart.append('svg')
    svg.attr('width', width)
    svg.attr('height', height)

    const shade = svg.append('rect')
    shade.attr('x', x(62))
    shade.attr('y', marginTop)
    shade.attr('width', x(100) - x(62))
    shade.attr('height', height - marginTop - marginBottom)
    shade.attr('fill', colors.cutoff)
    shade.attr('opacity', 0.05)

    const shadeLabel = svg.append('text')
    shadeLabel.attr('x', x(62) + 6)
    shadeLabel.attr('y', marginTop - 8)
    shadeLabel.attr('class', 'axis')
    shadeLabel.attr('fill', colors.cutoff)
    shadeLabel.text('Foresthill · mile 62')

    const placeTicks = [1]
    for (let place = 10; place <= maxPlace; place = place + 10) {
        placeTicks.push(place)
    }

    for (let i = 0; i < placeTicks.length; i++) {
        const tick = placeTicks[i]
        const yPosition = y(tick)

        const gridline = svg.append('line')
        gridline.attr('x1', marginLeft)
        gridline.attr('x2', width - marginRight)
        gridline.attr('y1', yPosition)
        gridline.attr('y2', yPosition)
        gridline.attr('class', 'gridline')

        const label = svg.append('text')
        label.attr('x', marginLeft - 8)
        label.attr('y', yPosition + 4)
        label.attr('text-anchor', 'end')
        label.attr('class', 'axis')
        label.text(tick)
    }

    for (let i = 0; i < mileTicks.length; i++) {
        const tick = mileTicks[i]
        const label = svg.append('text')
        label.attr('x', x(tick))
        label.attr('y', height - marginBottom + 20)
        label.attr('text-anchor', 'middle')
        label.attr('class', 'axis')
        label.text(tick)
    }

    const milesLabel = svg.append('text')
    milesLabel.attr('x', (marginLeft + width - marginRight) / 2)
    milesLabel.attr('y', height - 2)
    milesLabel.attr('text-anchor', 'middle')
    milesLabel.attr('class', 'axis')
    milesLabel.text('miles')

    const legend = svg.append('g')
    legend.attr('transform', 'translate(' + (width - marginRight - 92) + ',' + (marginTop - 16) + ')')

    const legendItems = [
        { text: 'Men', color: colors.men, offset: 0 },
        { text: 'Women', color: colors.women, offset: 46 }
    ]

    for (let i = 0; i < legendItems.length; i++) {
        const item = legendItems[i]

        const legendLine = legend.append('line')
        legendLine.attr('x1', item.offset)
        legendLine.attr('x2', item.offset + 12)
        legendLine.attr('y1', 0)
        legendLine.attr('y2', 0)
        legendLine.attr('stroke', item.color)
        legendLine.attr('stroke-width', 2.4)

        const legendText = legend.append('text')
        legendText.attr('x', item.offset + 16)
        legendText.attr('y', 4)
        legendText.attr('class', 'axis')
        legendText.text(item.text)
    }

    function seriesFor(runner) {
        const points = []
        for (let i = 0; i < stations.length; i++) {
            const station = stations[i]
            const place = runner.pos[i]
            if (place != null && place > 0) {
                points.push({ mile: station.mile, place: place })
            }
        }
        points.sort(function (a, b) { return a.mile - b.mile })
        return points
    }

    const line = d3.line()
    line.x(function (point) { return x(point.mile) })
    line.y(function (point) { return y(point.place) })
    line.curve(d3.curveLinear)

    const lineGroup = svg.append('g')

    const lineSelection = lineGroup.selectAll('.runner-line')
        .data(runners, function (runner) { return runner.id })
    const lines = lineSelection.join('path')
    lines.attr('class', 'runner-line')
    lines.attr('data-id', function (runner) { return runner.id })
    lines.attr('fill', 'none')
    lines.attr('stroke-width', 1.6)
    lines.attr('stroke', function (runner) { return genderColor(runner.gender) })
    lines.attr('opacity', 0.85)
    lines.attr('d', function (runner) { return line(seriesFor(runner)) })

    const hitSelection = lineGroup.selectAll('.hit')
        .data(runners, function (runner) { return runner.id })
    const hitAreas = hitSelection.join('path')
    hitAreas.attr('class', 'hit')
    hitAreas.attr('fill', 'none')
    hitAreas.attr('stroke', 'transparent')
    hitAreas.attr('stroke-width', 11)
    hitAreas.attr('d', function (runner) { return line(seriesFor(runner)) })
    hitAreas.style('cursor', 'crosshair')

    function highlightRunner(id) {
        const lineElements = document.querySelectorAll('#replay-chart .runner-line')
        for (let i = 0; i < lineElements.length; i++) {
            const lineElement = lineElements[i]
            const lineId = lineElement.getAttribute('data-id')

            if (id === null) {
                lineElement.setAttribute('opacity', 0.85)
                lineElement.setAttribute('stroke-width', 1.6)
            } else if (lineId === String(id)) {
                lineElement.setAttribute('opacity', 1)
                lineElement.setAttribute('stroke-width', 3)
            } else {
                lineElement.setAttribute('opacity', 0.14)
                lineElement.setAttribute('stroke-width', 1.6)
            }
        }
    }

    hitAreas.on('mouseenter', function (event, runner) {
        highlightRunner(runner.id)
        showTooltip(runnerTooltip(runner), event)
    })

    hitAreas.on('mousemove', function (event, runner) {
        showTooltip(runnerTooltip(runner), event)
    })

    hitAreas.on('mouseleave', function () {
        highlightRunner(null)
        hideTooltip()
    })

    const guide = svg.append('line')
    guide.attr('y1', marginTop)
    guide.attr('y2', height - marginBottom)
    guide.attr('stroke', colors.ink)
    guide.attr('stroke-width', 1)
    guide.attr('stroke-dasharray', '3 3')
    guide.attr('opacity', 0.55)
    guide.attr('pointer-events', 'none')

    const dotSelection = svg.selectAll('.place-dot')
        .data(runners, function (runner) { return runner.id })
    const placeDots = dotSelection.join('circle')
    placeDots.attr('class', 'place-dot')
    placeDots.attr('r', 4)
    placeDots.attr('fill', function (runner) { return genderColor(runner.gender) })
    placeDots.attr('stroke', 'white')
    placeDots.attr('stroke-width', 1.5)
    placeDots.attr('pointer-events', 'none')

    function placeAt(points, mile) {
        let previous = null

        for (let i = 0; i < points.length; i++) {
            const point = points[i]

            if (point.mile <= mile) {
                previous = point
            } else {
                if (previous === null) {
                    return null
                }
                const ratio = (mile - previous.mile) / (point.mile - previous.mile)
                return previous.place + ratio * (point.place - previous.place)
            }
        }

        if (previous === null) {
            return null
        }
        return previous.place
    }

    const pointsById = {}
    for (let i = 0; i < runners.length; i++) {
        pointsById[runners[i].id] = seriesFor(runners[i])
    }

    function moveToMile(mile) {
        guide.attr('x1', x(mile))
        guide.attr('x2', x(mile))

        const dotElements = document.querySelectorAll('#replay-chart .place-dot')
        for (let i = 0; i < runners.length; i++) {
            const runner = runners[i]
            const dots = pointsById[runner.id]
            const place = placeAt(dots, mile)
            const dot = dotElements[i]

            dot.setAttribute('cx', x(mile))

            if (place === null) {
                dot.setAttribute('cy', -20)
                dot.setAttribute('opacity', 0)
            } else {
                dot.setAttribute('cy', y(place))
                dot.setAttribute('opacity', 1)
            }
        }

        document.getElementById('mile-label').textContent = Math.round(mile) + ' mi'
    }

    moveToMile(100)
    updateScrubber = moveToMile
}

function stopPlayback() {
    if (timer !== null) {
        clearInterval(timer)
        timer = null
    }
    document.getElementById('play').textContent = '▶ Play'
}

function setupControls() {
    const scrub = document.getElementById('scrub')
    const playButton = document.getElementById('play')

    scrub.addEventListener('input', function () {
        stopPlayback()

        if (updateScrubber !== null) {
            updateScrubber(Number(scrub.value))
        }
    })

    playButton.addEventListener('click', function () {
        if (updateScrubber === null) {
            return
        }

        if (timer !== null) {
            stopPlayback()
            return
        }

        const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
        if (reduceMotion) {
            scrub.value = 100
            updateScrubber(100)
            return
        }

        if (Number(scrub.value) >= 100) {
            scrub.value = 0
            updateScrubber(0)
        }

        playButton.textContent = '❚❚ Pause'

        timer = setInterval(function () {
            let mile = Number(scrub.value) + 1
            if (mile > 100) {
                mile = 100
            }

            scrub.value = mile
            updateScrubber(mile)

            if (mile >= 100) {
                stopPlayback()
            }
        }, 90)
    })
}

function showLoadError(error) {
    console.error(error)

    const ridgeChart = document.getElementById('ridge-chart')
    ridgeChart.innerHTML = '<p class="note">Could not load the data files. Serve the folder over HTTP.</p>'

    const replayChart = document.getElementById('replay-chart')
    replayChart.innerHTML = ''
}

Promise.all([
    d3.json('data/finishes.json'),
    d3.json('data/splits.json')
]).then(function (results) {
    const finishes = results[0]
    const splits = results[1]

    allData = { fin: finishes, spl: splits }
    setupControls()
    drawRidge()
    drawRace()

    window.addEventListener('resize', function () {
        document.getElementById('scrub').value = 100
        drawRidge()
        drawRace()
    })
}).catch(showLoadError)
