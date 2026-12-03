document.getElementById("welcomeBaggot").remove()

let siteVersion = 20260401
let currentVersion = localStorage.getItem("version")
let lastShitAdded = "2026/04/01: Groups now have a minimum height, so moving around feels less schizophrenic. Added an annoying pop-up to remind us about the monthly shop reset. Made maintenances also change a content's starting time on the shifted JP schedule, and fixed tooltips not reflecting the updated time.<br>2026/03/21: Raid links should now have youtube links too.<br>2026/03/10: Right-clicking a cell lets you create a basic <b>AP hoarding timeline</b> for that cell (preferably a maintenance/event/welfare cell). It'll show up in the maintenance lane. Right clicking it deletes it.<br>2026/02/27: Clicking on a raid should now open its <b>souriki-border</b> page.<br>2026/01/29: Fixed the shifted JP schedule not shifting content before an acceleration period concludes<br>2025/12/15: Clicking on a (future) Maintenance/Stream cell will ask to open its related link, if it's already available and I didn't forget about it.<br>2025/08/08: The shifted JP schedule will now also have the raids/campaigns shifted when needed/possible. The current JP schedule remains unchanged."
if ( !currentVersion || Number(currentVersion) < siteVersion ) {
  Swal.fire({
    title: "Changelog",
    html: lastShitAdded
  })
  .then(()=>{
    shopReminder()
  })
  localStorage.setItem("version", siteVersion)
}
else shopReminder()

//https://visjs.github.io/vis-timeline/docs/timeline/
prevRegion = 2
region = Number(localStorage.getItem("roadmap-region")) || 2 // 0 = confirmed global, 1 = "JP", 2 = both, 3 = current JP
confirmed.forEach(a=>{
  a.title = a.content + "<br>Confirmed: " + a.start.toString().substr(0,16).replace("T"," ") + " " + new Date(a.start).toLocaleString('en-us', {  timeZone: "UTC", weekday: 'long' }).substr(0,3)
  if (a.end) {
    a.duration = Math.ceil((Date.parse(new Date(a.end)) - Date.parse(new Date(a.start)))/(1000*60*60*24))
    a.title += " ~ " + a.end.toString().substr(0,16).replace("T"," ") + " " + new Date(a.end).toLocaleString('en-us', {  timeZone: "UTC", weekday: 'long' }).substr(0,3) +" " + a.duration + "d"
  }
  a.title += "(UTC y-m-d)"
})

// ---------- raid cells: multi-color background + colored T/L/I/A blocks ----------
// item.content stays plain text (search, click pop-up and LBA link logic read it).
// The blocks are only drawn by raidTemplate(), which vis calls when an item gets (re)drawn.
const RAID_DIFF_LETTER = { LUN: "L", TOR: "T", INS: "I" }
const RAID_ATK_ICON = "A"   // could be "⚔" (sword), but its look depends on the user's fonts
const RAID_LIGHT_TEXT = ["blue", "red", "purple"]   // colors that need white text, like the cells already do

;(function injectRaidBlockStyle(){
  if (document.getElementById("raidBlockStyle")) return
  let st = document.createElement("style")
  st.id = "raidBlockStyle"
  st.textContent = ".rb{display:inline-block;min-width:1.3em;margin-left:2px;padding:0 2px;text-align:center;font-size:11px;font-weight:bold;line-height:1.15;vertical-align:middle;border:1px solid rgba(0,0,0,.65);border-radius:3px}" +
                   ".rb-gap{margin-left:6px}" +
                   ".rb-atk{border-radius:50%;min-width:1.4em}" +
                   ".rb-chip{padding:0 4px;border-radius:3px}"
  document.head.appendChild(st)
})()

// "[GA] Boss Indoors (Blue+Red TOR / Yellow INS) (Red atk)"
//   -> { text: "[GA] Boss Indoors", atk: "red", diffs: [{colors:["blue","red"], diff:"TOR"}, {colors:["yellow"], diff:"INS"}] }
// diffs come in the crawler's order (LUN, TOR, INS), so diffs[0] is the highest difficulty.
function parseRaidContent(content) {
  let text = String(content).replace(/<\/?u>/g, "")
  let atk = null, diffs = []
  let m = text.match(/\s*\((\w+) atk\)\s*$/)
  if (m) { atk = m[1].toLowerCase(); text = text.slice(0, m.index) }
  m = text.match(/\s*\(([^()]*\b(?:LUN|TOR|INS)\b[^()]*)\)\s*$/)
  if (m) {
    diffs = m[1].split(" / ").map(p => {
      let [c, d] = p.trim().split(" ")
      return { colors: c.split("+").map(x => x.toLowerCase()), diff: d }
    }).filter(d => RAID_DIFF_LETTER[d.diff])
    text = text.slice(0, m.index)
  }
  return { text, atk, diffs }
}

// hard-stop gradient: ["red","blue"] -> red | blue halves
function raidGradient(colors) {
  let n = colors.length
  let stops = colors.map((c, i) => c + " " + (i*100/n) + "%, " + c + " " + ((i+1)*100/n) + "%")
  return "linear-gradient(90deg, " + stops.join(", ") + ")"
}

function raidBlock(letter, color, extraClass) {
  let b = document.createElement("span")
  b.className = "rb" + (extraClass ? " " + extraClass : "")
  b.style.backgroundColor = color
  b.style.color = RAID_LIGHT_TEXT.includes(color) ? "white" : "black"
  b.textContent = letter
  return b
}

// vis "template" option. Returns a DOM element (skips vis' XSS filter, which strips style/class).
// Anything that isn't a GA/TA/LBA raid with something to draw keeps its normal text content.
function raidTemplate(item) {
  if (!item || !item.content || !item.group || !item.group.includes("Raid") || !["GA", "TA", "LBA"].includes(item.subgroup)) return item && item.content
  let p = parseRaidContent(item.content)
  if (!p.atk && p.diffs.length == 0) return item.content
  let wrap = document.createElement("span")
  let u = document.createElement("u")
  u.textContent = p.text
  if (item.titleChip) {
    let chip = document.createElement("span")
    chip.className = "rb-chip"
    chip.style.color = RAID_LIGHT_TEXT.includes(item.titleChip) ? "white" : "black"
    chip.style.backgroundColor = item.titleChip
    chip.style.backgroundColor = "color-mix(in srgb, " + item.titleChip + " 85%, transparent)"   // slightly see-through; browsers without color-mix keep the solid color above
    chip.appendChild(u)
    wrap.appendChild(chip)
  }
  else wrap.appendChild(u)
  p.diffs.forEach((d, i) => {
    d.colors.forEach((c, j) => wrap.appendChild(raidBlock(RAID_DIFF_LETTER[d.diff], c, j == 0 && i > 0 ? "rb-gap" : "")))
  })
  if (p.atk) wrap.appendChild(raidBlock(RAID_ATK_ICON, p.atk, "rb-gap rb-atk"))
  return wrap
}

function getItems(extraItemsArray){
  allData = []
  if ([1,2,3].includes(region)) allData = JSON.parse(JSON.stringify(jpSched))
  if ([0,2].includes(region)) JSON.parse(JSON.stringify(confirmed)).forEach(a=>allData.push(a))
  if (region == 2) {
    //add empty line to separate them
    allData.push({
      content: "",
      start: Math.min(...allData.map(x => Date.parse(x.start)).filter((a)=>!isNaN(a)) ),
      end: Math.max(...allData.map(x => Date.parse(x.end)).filter((a)=>!isNaN(a))),
      group: "-",
      subgroup: "",
      style: "color:black; font-weight:bold; background-color:black;height:5px "
    })
  }

  if (extraItemsArray) allData = allData.concat(extraItemsArray)

  allData.forEach((a,i)=>{
    a.id = i
    if (!a.end) a.type = "point"
    if (a.group.includes("Raid") && a.subgroup == "GA") {
      // highest difficulty has several colors -> split the cell between them
      let top = parseRaidContent(a.content).diffs[0]
      if (top && top.colors.length > 1) {
        let light = top.colors.every(c => RAID_LIGHT_TEXT.includes(c))
        a.style = "color:" + (light ? "white" : "black") + ";background:" + raidGradient(top.colors)
        // dark + light colors in one cell: no single text color reads on both halves, so the title gets a label
        // in the cell's first color (text color picked for that color), instead of an unrelated one
        if (!light && top.colors.some(c => RAID_LIGHT_TEXT.includes(c))) a.titleChip = top.colors[0]
      }
    }
    if (a.url || (a.group.includes("Raid") && ["TA", "JFD", "GA", "LBA"].includes(a.subgroup))  || (a.group == "G Event" && a.jpName) ) {
      a.content = "<u>" + a.content + "</u>"
    }
  })

  if (prevRegion == 3) {
    allData.forEach(a=>{
      if (a.startG) a.start = a.startG
      if (a.endG) a.end = a.endG
    })
    timeline.setCurrentTime(new Date())
  }
  else if (region == 3) {
    allData.forEach(a=>{
      if (a.startJp) a.start = a.startJp
      if (a.endJp) a.end = a.endJp
    })
    allData = allData.filter(a=>{return a.subgroup != "Acceleration"})
    timeline.setCurrentTime(new Date().toLocaleString("ja", { timeZone: "Asia/Tokyo"}))
  }
  allData.forEach((a,i)=>{
    if (a.group.includes("Gacha") && (a.content.includes("Welfare") && !a.content.includes("Perm Welfare")) && Date.parse(a.start) > (Date.now()) && !ignoredHoardWarnings.includes(a.start + a.content) ) {
      let hoardWarning = {
        content: "Hoard AP?",
        group: a.group[0] + " Maint",
        style: "color:black; background-color:lightgreen",
        title: "Right-click this, or the welfare/maintenance/etc cells, to display better info.",
        hoardGroup: allData.length,
        id: allData.length,
        welfare: a.start + a.content
      }
      let maint = allData.find(m=>{return (m.group == a.group[0] + " Maint" && m.end == a.start ) })
      hoardWarning.start = new Date(Date.parse(a.start) - 2.5*24*60*60*1000)
      if (maint) hoardWarning.end = maint.end
      else hoardWarning.end = new Date(Date.parse(a.start) + 8*60*60*1000)
      allData.push(hoardWarning)
    }
  })
  return new vis.DataSet(allData)
}

function getGroup(){
  //colors and shit
  if (region == 0) {
    var names = ["G Maint","G Gacha","G Event","G Raid","G Camp","G Other"]
    var styles = ["red","lightgrey","yellow","pink","lightgreen","lightblue"]
    var styles2 = ["black","black","black","black","black","black"]
  }
  else if ([1,3].includes(region)) {
    var names = ["J Maint","J Gacha","J Event","J Raid","J Camp","J Other"]
    var styles = ["red","lightgrey","yellow","pink","lightgreen","lightblue"]
    var styles2 = ["black","black","black","black","black","black"]
  }
  else if (region == 2) {
    var names = ["G Maint","G Gacha","G Event","G Raid","G Camp","G Other","-","J Maint","J Gacha","J Event","J Raid","J Camp","J Other"]
    var styles = ["red","lightgrey","yellow","pink","lightgreen","lightblue","white","red","lightgrey","yellow","pink","lightgreen","lightblue"]
    var styles2 = ["black","black","black","black","black","black","white","black","black","black","black","black","black"]
  }

  var groups = new vis.DataSet();
  for (let g = 0; g < names.length; g++) {
    let add = ""
    if (names[g] == "-") add = "; height:500px;font-size:0px"
    groups.add({id: names[g], content: names[g], style: "color:" + styles2[g]+ "; text-align:right; font-weight:bold; width: 80px; background-color:" + styles[g] + add});
  }
  return groups
}

apHoardingItems = {"0": [], "1": [], "2": [], "3": [] }
ignoredHoardWarnings = []
async function createHoardingTips(ev){
  ev.event.preventDefault()
  if (!ev.group || !ev.item) return
  let item = allData[ev.item]
  let maintEndTime = item.end
  if (item.subgroup == "hoarding") {
    response = await Swal.fire({
      title: "Remove these event's AP hoarding tips?",
      showCancelButton: true,
    });
    if (response.isConfirmed) {
      apHoardingItems[region] = apHoardingItems[region].filter(i=>{
        return i.hoardGroup != item.hoardGroup
      })
      plotStuff(region, apHoardingItems[region])
      timeline.moveTo(maintEndTime)
      currentSelection = item.hoardEvent
      flashItem(item.hoardEvent)
    }
    return
  }
  let group = ev.group.substr(0,2) + "Maint"

  if (!item.group.includes("Maint") && Date.parse(item.start) > Date.now() ) maintEndTime = item.start

  let timezone = "UTC"
  if (region == 3) timezone = "JST"

  let buffer = await Swal.fire({
    input: "number",
    title: "HOARDING AP?\nInput your buffer time:",
    html: `How many <b style="color:lightblue">hours</b> do you think maintenance could get extendend, or how long after maintenance ends you'll dump your hoarded AP?
    <br>Setting a higher buffer gives you less AP to hoard, but higher safety from losing everything if maintenance gets extended for too long.
    <br>Don't forget to add to your buffer the time your BA takes to update, you'll need to buy pakejis, roll, buy more pakejis, roll, post your exploits on /bag/, and clear missions!
    <br><br>According to what you've clicked, maintenence is supposed to end at
    <p style='text-align:center;font-size:25px;color:lightblue'>` + new Date(maintEndTime).toISOString().slice(0,-8).replace("T"," ") + " " + timezone + "</p>" +
    "If that's not the correct ending time (because there's no confirmed maint time in the roadmap yet), then add the maintenance duration to the buffer you input (usually <a target='_blank' href='https://forum.nexon.com/bluearchive-en/'> +3~6 hours on Global</a>, and <a target='_blank' href='https://bluearchive.jp/news/newsJump'>+6~8 on JP</a>)",
    footer: "This very basic AP hoarding guide was done in a hurry, without much thought, so it might be missing something or be completely wrong.<br>It's 100% not my fault if your're dumb enough to trust me, follow this guide and lose your AP!<br>Also, adapt your plans if you've got the AP pakeji up. Or don't make any hoarding plan at all, you might be a happier sensei that way!",
    showCancelButton: true,
    didOpen: () => {
      Swal.getInput().step = "0.5"
      Swal.getInput().min = "0.5"
      Swal.getInput().placeholder = "hours"
      Swal.getInput().value = "6"
      Swal.getInput().style.textAlign = "center"
      Swal.getInput().style.color = "white"
      Swal.getInput().style.fontWeight = "bold"
      Swal.getInput().select()
    },
    inputValidator: (value) => {
      if (!value) {
        return "Invalid Value...";
      }
    }
  });
  if (!buffer || !buffer.isConfirmed) return
  let apDumpingTime = Date.parse(maintEndTime) + parseFloat(buffer.value)*60*60*1000
  let hoardGroup = Date.now()
  let newEntries = [
    {
      content: "D",
      start: new Date(maintEndTime).toLocaleString("ja"),
      end: new Date(Date.parse(maintEndTime) + 24*60*60*1000).toLocaleString("ja"),
      title: "DUMP all your hoarded/mailed AP after maint ends and<br>BEFORE they expire at around " + new Date(apDumpingTime).toLocaleString("ja") + " (Y/M/D H:M " + timezone + ")<br>Collect and use your cafe AP at that time too.<br><br>Use your PVP refresh + dailies AP before reset.<br><br>Your buffer was set to " + buffer.value + " hours<br><br>Good luck!<br><br>Right-click to delete this event's AP hoarding tips group.",
      subgroup: "hoarding",
      hoardGroup: hoardGroup,
      hoardEvent: ev.item,
      style: "color:black; background-color:lightgreen",
      group: group
    },
    {
      content: "3",
      title: "Collect your daily APs (Cafe + Daily Tasks + PVP refresh + Free Pakeji).<br><br>You should now have 999 on hand and<br>at least (739 + 150 + 90*4 + 10 + ~7*10 club APs) in your mail<br><br>To collect your Cafe AP, and PVP/Raid rewards,<br>you need to have 998 on hand at most.<br>You can lose 1 AP by forfeiting a normal mission.<br><br>Right-click to delete this event's AP hoarding tips group.",
      subgroup: "hoarding",
      hoardGroup: hoardGroup,
      hoardEvent: ev.item,
      style: "color:black; background-color:lightgreen",
      group: group
    },
    {
      content: "2",
      title: "Collect your PVP and raid rewards, if possible.<br>Then collect your cafe AP first, then your dailies to have 999 or 998 AP.<br><br>To collect PVP/raid rewards, you have to hold 998 AP at most.<br>If you're collecting them after reaching 999 AP,<br>you can lose 1 AP by forfeiting a normal mission.<br><br>If you didn't save your daily task APs,<br>then buy AP with PVP coins to reach 999<br><br>If needed, use/save any extra AP that gets sent to the mail on 3x hards<br>or whatever after the daily reset, and before the mail AP expires.<br><br>Beware that to collect that mailed AP,<br>your current AP needs to have enough room for that AP<br>(if you're collecting 50 mailed AP, you'll need to have at most 949 AP<br><br>Right-click to delete this event's AP hoarding tips group.",
      subgroup: "hoarding",
      hoardGroup: hoardGroup,
      hoardEvent: ev.item,
      style: "color:black; background-color:lightgreen",
      group: group
    },
    {
      content: "1",
      title: "Collect your cafe AP and use most of your AP in a way<br>that it'll natural regen to the cap (240) by this time tomorrow<br><br>We regen 1 AP every 6 min, or 10AP per hour,<br>so basically, having 0 AP on hand right now should be fine,<br>but you could save some AP to use on hards after reset for the keystone.<br><br>You could save a daily task AP or 2 until then too, just in case.<br><br>This is to set up so you'll have 999 AP on hand after 24h from now.<br>(739 cafe AP, 240- normal regen, 30+ from the dailies) <br><br>Right-click to delete this event's AP hoarding tips group.",
      subgroup: "hoarding",
      hoardGroup: hoardGroup,
      hoardEvent: ev.item,
      style: "color:black; background-color:lightgreen",
      group: group
    },
    {
      content: "0",
      title: "After " + new Date(apDumpingTime - 7*24*60*60*1000).toLocaleString("ja") + " and before daily reset<br>Visit your club to send its AP to the mail,<br>and start saving your club + login AP in the mail, unless they're about to expire<br><br>You can visit your club anytime during the next days.<br><br>Right-click to delete this event's AP hoarding tips group.<br>",
      start: new Date(apDumpingTime - 7*24*60*60*1000).toLocaleString("ja"),
      end: new Date(apDumpingTime - 6*24*60*60*1000).toLocaleString("ja"),
      subgroup: "hoarding",
      hoardGroup: hoardGroup,
      hoardEvent: ev.item,
      style: "color:black; background-color:lightgreen",
      group: group
    },
  ]

  for (let i = 1 ; i < 4 ; i++) {
    newEntries[i].end = new Date(apDumpingTime).toLocaleString("ja")
    apDumpingTime -= 24*60*60*1000
    newEntries[i].start = new Date(apDumpingTime).toLocaleString("ja")
    newEntries[i].title = "At around " + newEntries[i].start.slice(0,-3) + " (Y/M/D H:M " + timezone + "):<br>" + newEntries[i].title + "<br>"
  }

  if (!apHoardingItems[region]) apHoardingItems[region] = []
  apHoardingItems[region] = apHoardingItems[region].concat(newEntries)
  if (item.welfare) ignoredHoardWarnings.push(item.welfare)
  plotStuff(region, apHoardingItems[region])
  timeline.moveTo(maintEndTime)
  currentSelection = ev.item
  flashItem(ev.item)
  Swal.fire({
    title: "AP hoarding timeline created in the Maintenance Lane.",
    text: "Hover over them to see the details.",
    toast: true,
    showConfirmButton: false,
    timer: 5000,
    position: "top-end"
  })
}

function shopReminder() {
  const today = new Date();
  const endOfMonth = new Date(today.getFullYear(), today.getMonth() + 1, 0);
  const daysUntilEndOfMonth = endOfMonth.getDate() - today.getDate();
  if (daysUntilEndOfMonth <= 5) {
    Swal.fire({
      title: "<a style='color:red'>Shop reset reminder</a>",
      html: "Go give Sora/Momoka your coins!",
      toast: true,
      showConfirmButton: false,
      timer: 10000,
      position: "top"
    })
  }
}

function run(){
  document.documentElement.style.setProperty("--gridColor","#f5f5f5")
  let darkmode = Number(localStorage.getItem("roadmap-darkMode") || 1)
  if (darkmode) changeDarkMode()
  document.getElementById("spanChangelog").innerText = new Date().toLocaleString("ja").split(" ")[0] + ": I got raped today again... But I won't let it happen tomorrow!"
  document.getElementById("spanChangelog").innerHTML += "<br>" + lastShitAdded
  var container = document.getElementById('visualization');
  timeline = new vis.Timeline(container);
  timeline.on("click",endSearch)
  timeline.on("contextmenu", createHoardingTips)
  timeline.on("select",itemClicked)
  plotStuff(region)
  //adding buttons to scroll back to today or the end of the graph
  btnToday = document.createElement("button")
  btnToday.innerText = "2day"
  btnToday.onclick = function(){ timeline.setWindow(new Date(Date.parse(new Date()) - 0.05*60*24*60*60*1000),new Date(Date.parse(new Date()) + 0.95*60*24*60*60*1000)) }
  btnToday.style.position = "absolute"
  btnToday.style.top = "1px"
  btnToday.style.left = "1px"
  btnToday.style.width = "40px"
  btnToday.style.height = "48px"
  container.appendChild(btnToday)
  btnToday2 = btnToday.cloneNode(true)
  btnToday2.style.top = "auto"
  btnToday2.style.bottom = "1px"
  btnToday2.onclick = function(){ timeline.setWindow(new Date(Date.parse(new Date()) - 0.05*60*24*60*60*1000),new Date(Date.parse(new Date()) + 0.95*60*24*60*60*1000)) }
  container.appendChild(btnToday2)

  function go2EOS(){
    let lastDay = Math.max(...allData.map(x => {if (x.end) return Date.parse(x.end)}).filter((a)=>!isNaN(a)))
    timeline.setWindow(new Date( lastDay - 0.95*60*24*60*60*1000) , new Date( lastDay + 0.05*60*24*60*60*1000) )
  }
  btnEOS = document.createElement("img")
  btnEOS.src = "eos.jpg"
  btnEOS.onclick = function(){go2EOS()}
  btnEOS.style.position = "absolute"
  btnEOS.style.top = "6px"
  btnEOS.style.left = "38px"
  btnEOS.style.width = "47px"
  btnEOS.style.rotate = "-90deg"
  container.appendChild(btnEOS)
  btnEOS2 = btnEOS.cloneNode(true)
  btnEOS2.style.top = "auto"
  btnEOS2.style.bottom = "6px"
  btnEOS2.onclick = function(){go2EOS()}
  container.appendChild(btnEOS2)
}

function plotStuff(region, extraItemsArray){
  localStorage.setItem("roadmap-region", region)
  var items = getItems(extraItemsArray)
  var groups = getGroup()
  var options = {
    groupHeightMode: "fitItems",
    zoomKey: "ctrlKey",
    zoomMin: 0.8*24*60*60*1000,
    zoomMax: 6.5*30*24*60*60*1000,
    zoomFriction: 10,
    start: new Date(Date.parse(new Date()) - 0.05*60*24*60*60*1000),
    end: new Date(Date.parse(new Date()) + 0.95*60*24*60*60*1000),
    cluster: false,
    template: raidTemplate,
    horizontalScroll: false,
    moment: function(date) { return vis.moment(date); },
    orientation: {
      axis: "both",
      item: "top"
    },
    tooltip: {
      followMouse: true,
      delay: 0,
      overflowMethod: "cap",
      template: function (item, element, data) {
        var html = "<a id='tooltip" + item + "'>"+item.title+"</a>"
        if (item.start && item.subgroup != "Acceleration") {
          let now = new Date()
          if (region == 3 ) now = now.toLocaleString("ja", { timeZone: "Asia/Tokyo"})
          now = Date.parse(now)
          let start = Date.parse(new Date(item.start))
          let end;
          if (item.end) end = Date.parse(new Date(item.end))
          if ( now > start && now < end) { 
            let timeGone = (now - start)/1000/60/60/24
            let hoursGone = timeGone%1*24
            let minGone = hoursGone%1*60
            html += "<br>>Started ~" + ("0"+Math.floor(timeGone).toFixed(0)).slice(-2) + "d " + ("0"+Math.floor(hoursGone).toFixed(0)).slice(-2) + "h " + ("0"+Math.floor(minGone).toFixed(0)).slice(-2) + "m ago"
            if (end) {
              let timeLeft = (end - now)/1000/60/60/24
              let hoursLeft = timeLeft%1*24
              let minLeft = hoursLeft%1*60
              html += "<br>>Ends in ~" + ("0"+Math.floor(timeLeft).toFixed(0)).slice(-2) + "d " + ("0"+Math.floor(hoursLeft).toFixed(0)).slice(-2) + "h " + ("0"+Math.floor(minLeft).toFixed(0)).slice(-2) + "m"
            }
          }
          else  {
            if ( now < start ) {
              let time2Start = (start - now)/1000/60/60/24
              let hours2Start = time2Start%1*24
              let min2Start = hours2Start%1*60
              let timeLeft = (end - now)/1000/60/60/24
              let hoursLeft = timeLeft%1*24
              let minLeft = hoursLeft%1*60
              html += "<br>>Starts in ~" + Math.floor(time2Start).toFixed(0) + "d " + Math.floor(hours2Start).toFixed(0) + "h " + Math.floor(min2Start).toFixed(0) + "m"
              if (item.group.includes("Maint") && item.subgroup != "Stream" && timeLeft < 7) html += "<br>>Ends in ~" + Math.floor(timeLeft).toFixed(0).slice(-2) + "d " + ("0"+Math.floor(hoursLeft).toFixed(0)).slice(-2) + "h " + ("0"+Math.floor(minLeft).toFixed(0)).slice(-2) + "m"
            }
            else {
              if (end && item.subgroup != "Stream") {
                let timeLeft = -((end - now)/1000/60/60/24).toFixed(0)
                html += "<br>>Ended ~" + Math.floor(timeLeft).toFixed(0) + " days ago"
              }
              else {
                let timeLeft = -((start - now)/1000/60/60/24).toFixed(0)
                html += "<br>>Added ~" + Math.floor(timeLeft).toFixed(0) + " days ago"
              }
            }
          }
        }
        return html;
      },
    },
    selectable: true,
    editable: {
      add: false,         // add new items by double tapping
      updateTime: false,  // drag items horizontally
      updateGroup: false, // drag items from one group to another
      remove: false,       // delete an item by tapping the delete button top right
      overrideItems: true  // allow these options to override item.editable
    },
  };
  timeline.setOptions(options);
  timeline.setGroups(groups);
  timeline.setItems(items);
  for (let i = 0 ; i < document.getElementsByClassName("regionSelect").length ; i++) document.getElementById("reg"+i).style.backgroundColor=""
  document.getElementById("reg"+region).style.backgroundColor = "lightblue"

  setLanesHeights()

  let couponsDiv = document.getElementById("couponCodes")
  if (region != 3) {
    let couponDates = Object.keys(coupons).filter(d=>{
      let couponDate = Date.parse(d)
      if (couponDate > Date.now()) return d
    })
    if (Object.keys(couponDates).length > 0) {
      couponsDiv.innerHTML = "<a style='color:red' href='https://mcoupon.nexon.com/bluearchive'>Global Coupons</a> (UTC): "
      Object.keys(couponDates).forEach((date,i)=>{
        date = couponDates[date]
        coupons[date][coupons[date].length -1] = "<b style='color:lightblue'>" + coupons[date][coupons[date].length -1] + "</b>"
        couponCodes = coupons[date].join(", ")
        couponsDiv.innerHTML += "Until <b style='color:red'>" + date.substr(5) + "</b>: " + couponCodes
        if (i < Object.keys(couponDates).length -1) couponsDiv.innerHTML += " | "
      })
    }
  }
  else couponsDiv.innerHTML = ""
}

function setLanesHeights(){
  let heights = {
    "Maint": "80px",
    "Gacha": "400px",
    "Event": "240px",
    "Raid": "120px",
    "Camp": "160px",
    "Other": "400px",
  }
  let groupsLanes = [...document.getElementsByClassName("vis-inner")]
  let contentsLanes = [...document.getElementsByClassName("vis-foreground")[0].childNodes]
  groupsLanes.forEach((g,i)=>{
    let type = g.textContent.split(" ")[1]
    if (heights[type]) {
      g.parentNode.style.minHeight = heights[type]
      contentsLanes[i].style.minHeight = heights[type]
    }
  })
}



function searchThis(searchInput){
  searchboxIsFocused = 1
  sType = document.getElementById("selectSearchType").value
  //still gotta make it search multiple words...
  searchInput = searchInput.toLowerCase().split(" ")
  let results = allData.filter(a=>{ 
    if (!["G Maint","J Maint","-"].includes(a.group) || ["Stream" , "Acceleration"].includes(a.subgroup)) {
      let bing = []
      for (let i = 0 ; i < searchInput.length; i++) {
        let searchMatch = 0
        if (searchInput[i][0] != "-") searchMatch = a.content.toLowerCase().includes(searchInput[i])
        else searchMatch = !a.content.toLowerCase().includes(searchInput[i].substr(1,searchInput[i].length))
        if (searchMatch) bing.push(1)
        else i = searchInput.length
      }
      if (bing.length == searchInput.length) return true 
    }
  })
  if (sType != "All") results = results.filter(a=>a.group.includes(sType))
  results = results.sort((a,b) => Date.parse(a.start) < Date.parse(b.start) ? 1 : -1)
  document.getElementById("searchResultsSpan").innerHTML = ""
  document.getElementById("searchResultsSpan").style.display = "block"
  document.getElementById("EndOfSearch").style.display = "inline-block"
  let count = 0
  for (let i in results) {
      let el = document.createElement("div")
      let chars = []
      if (results[i].content.includes("</a>")) {
        let arr = results[i].content.split("</a>")
        for (j in arr) {
          let arr2 = arr[j].split(">")
          if (arr2[arr2.length-1]) chars.push(arr2[arr2.length-1].trim())
        }
        chars = chars.join(" ")
      }
      else {
        chars = results[i].content
      }
      let resultDate = new Date(results[i].start).toISOString()
      let resultDateEnd = new Date(results[i].end).toISOString()
      let resultType = results[i].group
      let resultId = results[i].id
      let duration = results[i].duration
      el.innerHTML = "["+ resultDate.split("T")[0] + " - " + resultDateEnd.split("T")[0] + " "


      if (results[i].end) {
        let now = Date.parse(new Date())
        let start = Date.parse(new Date(results[i].start))
        let end = Date.parse(new Date(results[i].end))
        if (now < start) {
          let timeLeft = (start - now)/1000/60/60/24
          let hoursLeft = timeLeft%1*24
          let minLeft = hoursLeft%1*60
          el.innerHTML += "in ~" + Math.floor(timeLeft).toFixed(0)
          if (region != 3 && !results[i].title.includes("Confirmed")) el.innerHTML += "?"
          el.innerHTML += " +"
        }
      }


      el.innerHTML += ("0"+duration).slice(-3)
      if (region != 3 && !results[i].title.includes("Confirmed")) el.innerHTML += "?"
      el.innerHTML += "] &emsp;" + chars
      el.id = "searchResult" + resultId
      if (count%2 == 0) el.style.backgroundColor = "#999999"
      count++
      el.className = "searchResults"
      el.onclick = function(e){
        timeline.setSelection( resultId , { focus:1, zoom:0 })
        currentSelection = resultId
        flashItem(resultId)
        endSearch()
      }
      document.getElementById("searchResultsSpan").appendChild(el) 

  }
}

currentSelection = -1
function flashItem(resultId) {
  let c = 0
  while (c <= 15) {
    if (c%2==0) setTimeout(function(){if (currentSelection == resultId) timeline.setSelection( [] )},c*200)
    else setTimeout(function(){if (currentSelection == resultId) timeline.setSelection( resultId , { focus:1, zoom:0 })},c*200)
    c++
  }
}

async function itemClicked(item) {
  let itemId = item.items[0]
  if (typeof itemId === "undefined") {
    currentSelection = -1
    return
  }
  currentSelection = itemId
  let selectedItem = allData[itemId]
  let htmlContent = "<b>" + selectedItem.content.replace(/<u>|<\/u>/g,"") + "</b></br>"

  if ( allData[itemId].group.includes("Event") && allData[itemId].jpName ) {
    if ( allData[itemId].group.includes("G ") ) {
      let query = allData.findLast(i=>{ if (i.jpName && i.group == "J Event") return i.jpName == selectedItem.jpName })
      if (query) selectedItem = query
    }
    let eventTitle = selectedItem.jpName.split("～")
    if (selectedItem.jpName[0] == "～") eventTitle = eventTitle[1]
    else eventTitle = eventTitle[0]
    let youtube = "https://www.youtube.com/results?search_query=ブルアカ+チャレンジ+after:" + new Date(Date.parse(selectedItem.startJp) - 1*24*60*60*1000).toLocaleString("ja", { timeZone: "Asia/Tokyo"}).split(" ")[0].replace(/\//g,"-") + "+" +  eventTitle
    htmlContent += "<br><br>WIKI: <a href='" + selectedItem.url + "' target='_blank'>" + selectedItem.url + "</a><br><br>"
    htmlContent += "Challenges (Youtube): <a href='" + youtube + "' target='_blank'>" + youtube + "</a><br>(Some events don't have challenges)<br><br>"
    if (eventTitle != selectedItem.jpName) {
      htmlContent += "The event's japanese title may have been shortened in the youtube search query, because some uploads might not have the full title.<br>If you need its full title (because the search query is wrong), it's:<br>"
      htmlContent += "<a style='color:green'>" + selectedItem.jpName + "</a> and it should go after the \"after\" date"
    }
    openExternalLink( null , htmlContent)
    return
  }
  else if (allData[itemId]?.url) {
    openExternalLink(allData[itemId].url, htmlContent)
    return
  }
  else if (allData[itemId]?.season) {
    let url = "https://www.souriki-border.com/"
    let youtube = "https://www.youtube.com/results?search_query="
    let planaUrl = "https://www.plana-stats.com/JP/"

    let translations = {
      "Red": "(爆発 OR 軽装備)",
      "Yellow": "(貫通 OR 重装甲)",
      "Blue": "(神秘 OR 特殊装甲)",
      "Purple": "(振動 OR 弾力装甲)",
      "Green": "(分解 OR 複合装甲)",

      "Binah": "ビナー",
      "Chesed": "ケセド",
      "ShiroKuro": "シロクロ",
      "Hieronymus": "ヒエロ",
      "Kaiten": "カイテン",
      "Peroro": "ペロロ",
      "Hod": "ホド",
      "Goz": "ゴズ",
      "Gregorius": "グレゴリオ",
      "Hovercraft": "ホバークラフト",
      "Kurokage": "クロカゲ",
      "Geburah": "ゲブラ",
      "Yesod": "イェソド",
      "Drumbarka": "ドラム缶ガニ",
      "Nightmare Train": "ナイトメアトレイン",

      "Fury of Set": "セト",
      "Chokmah": "コクマー",
      "Tiphareth": "ティファレト",

      "TA": "総力戦",
      "GA": "大決戦",
      "JFD": "合同火力演習",
      "LBA": "制約解除決戦",

      "Urban": "市街地",
      "Indoors": "屋内",
      "Outdoors": "屋外",

      "Shooting": "射撃演習",
      "Defense": "防御演習",
      "Assault": "突破演習",
      "Breakthrough": "突破演習",
      "Escort": "護衛演習",

      "HC": "(HARDCORE OR HC)",
      "EX": "(EXTREME OR EX)",
      "INS": "(INSANE OR INS)",
      "TOR": "(TORMENT OR TOR OR TMT)",
      "LUN": "(LUNATIC OR LUN)"
    }
    function findJpRaid(itemId) {
      let selected = allData[itemId]
      let start = Date.parse(selected.start)
      let end = Date.parse(selected.end)
      let jpItem = allData.find(a=>{
        if ( (selected.subgroup == a.subgroup && selected.season == a.season) ) {
          return a
        }
        else if (a.boss && a.boss == selected.boss && a.startG) {
          let checkStart = Date.parse(a.startG)
          let checkEnd = Date.parse(a.endG)
          if (checkStart + 1*24*60*60*1000 > start && checkStart - 1*24*60*60*1000 < start && checkEnd + 1*24*60*60*1000 > end && checkEnd - 1*24*60*60*1000 < end ) {
            return a
          }
        }
      })
      return jpItem
    }

    if (!selectedItem.startJp) selectedItem = findJpRaid(itemId) || allData[itemId]

    youtube += translations[selectedItem.subgroup]
    if (selectedItem.boss) youtube += "+(" + translations[selectedItem.boss] + " OR " + selectedItem.boss + ")"
    //if (selectedItem.terrain) {
    //  let t = (Array.isArray(selectedItem.terrain) ? selectedItem.terrain : String(selectedItem.terrain).split("+")).map(x => translations[x])
    //  youtube += "+" + (t.length > 1 ? "(" + t.join(" OR ") + ")" : t[0])
    //}
    if (selectedItem.startJp) youtube += "+after:" + new Date(Date.parse(selectedItem.startJp) - 1*24*60*60*1000).toLocaleString("ja", { timeZone: "Asia/Tokyo"}).split(" ")[0].replace(/\//g,"-")
    let endDate = 21*24*60*60*1000
    endDate = new Date(Date.parse(selectedItem.endJp) + endDate).toLocaleString("ja", { timeZone: "Asia/Tokyo"}).split(" ")[0].replace(/\//g,"-")
    if (selectedItem.endJp) youtube += "+before:" + endDate
    if (selectedItem.subgroup == "TA") {
      url += "total-assault"
      planaUrl += "TotalAssault"
      youtube = [youtube + "+" + translations.TOR]
    }
    else if (selectedItem.subgroup == "JFD") {
      url += "joint-firing-drill"
      youtube = [youtube]
    }
    else if (selectedItem.subgroup == "GA") {
      url += "grand-assault"
      planaUrl += "GrandAssault"
      if (selectedItem.defType) {
        let links = []
        for (let i in selectedItem.defType) {
          links.push(youtube + "+" + translations[selectedItem.defType[i]] + "+" + translations[i] )
        }
        youtube = links
      }
      else youtube = [youtube]
    }
    else if (selectedItem.subgroup == "LBA") {
      url += "final-restriction-release/"
      if (selectedItem.content.toLowerCase().includes("fury of set")) {
        if (selectedItem.content.split(" (")[0].includes("Blue")) url += "fury-of-set/special"
        else url += "fury-of-set/light"
      }
      else if (selectedItem.content.toLowerCase().includes("chokmah")) {
        if (selectedItem.content.split(" (")[0].includes("Blue")) url += "chokmah/special"
        else url += "chokmah/heavy"
      }
      else if (selectedItem.content.toLowerCase().includes("tiphareth")) {
        if (selectedItem.content.split(" (")[0].includes("Purple")) url += "tiphareth/elastic"
        else url += "tiphareth/heavy"
      }
      youtube += "+" + translations[selectedItem.defType]
      htmlContent += "<br>Souriki-Border: <a href='" + url + "' target='_blank'>" + url + "</a>"
      htmlContent += "<br><br>Youtube:<br><a href='" + youtube + "' target='_blank'>" + youtube + "<a><br>"
      openExternalLink(null, htmlContent)
      return
    }
    url += "/" + selectedItem.season
    htmlContent += "<br>Souriki-Border: <a href='" + url + "' target='_blank'>" + url + "</a>"

    if (["TA","GA"].includes(selectedItem.subgroup) && selectedItem.startJp) {
      planaUrl += "/" + selectedItem.startJp.split("T")[0].replace(/-|\//g,"") + "/Rankings"
      htmlContent += "<br><br>Plana-Stats: <a href='" + planaUrl + "' target='_blank'>" + planaUrl + "</a>"
    }

    htmlContent += "<br><br>Youtube:"
    youtube.forEach((link,i)=>{
      htmlContent += "<br>"
      if (selectedItem.subgroup == "GA") {
        htmlContent += Object.keys(selectedItem.defType)[i] + ": "
      } 
      htmlContent += "<a href='" + link + "' target='_blank'>" + link + "<a>"  
    })
    htmlContent += "<br>"
    if (selectedItem.subgroup == "GA") htmlContent += `Removing the difficulty + color from any search above (everything after the dates) will show more videos than all links together.<br>Some uploads contain all colors, instead of just one, so they might not show up in those links.<br><br>`
    htmlContent += `For older clears, remove/change the "after:yyyy-mm-dd" from the search and maybe add the terrain`
    if (selectedItem.terrain) {
      // terrain can hold 2 terrains (e.g. "Indoors+Urban" for Nightmare Train); also tolerate an array
      let terrainList = Array.isArray(selectedItem.terrain) ? selectedItem.terrain : String(selectedItem.terrain).split("+")
      let terrainHtml = terrainList.map(t => "<a style='color:red'>" + translations[t] + "</a> (" + t + ")")
      htmlContent += (terrainList.length > 1 ? ", which for this one are " : ", which for this one should be ") + terrainHtml.join(" and ")
    }
    htmlContent += `.<br>`

    htmlContent += `<br>Keywords of interest:<br>- Blue Archive: <b>ブルアカ</b><br>`
    if (["TA", "GA"].includes(selectedItem.subgroup)) htmlContent += `- Difficulties: "(Hardcore OR HC)", "(Extreme OR EX)", "(Insane OR INS)", "(Torment OR TOR OR TMT)", "(Lunatic OR LUN)".<br>`
    htmlContent += `- Damage/Armor type: <a style='color:red'>Red: "(爆発 OR 軽装備)"</a> | <a style='color:yellow'>Yellow: "(貫通 OR 重装甲)"</a> | <a style='color:cyan'>Blue: "(神秘 OR 特殊装甲)"</a> | <a style='color:purple'>Purple: "(振動 OR 弾力装甲)"</a>| <a style='color:green'>Green: "(分解 OR 複合装甲)"</a><br>`
    htmlContent += `- Terrain: <a style='color:red'>市街地 (Urban)</a> | 屋内 (Indoors) | <a style='color:green'>屋外 (Outdoors/Field)</a>.<br>`
    if (["TA", "GA"].includes(selectedItem.subgroup)) htmlContent += `- Number of units: 1凸, 2凸, etc.<br>`
    htmlContent += `- Don't use a specific student: add "なし" after the student's name (e.g.: シミコなし. Get her name in the <a href='https://bluearchive.wiki/wiki/Characters' target='_blank'>wiki</a>).<br>`
    htmlContent += `<br>The more keywords you add, the less results you'll see, even if they should be valid. Worst offenders are the number of units and "no X student". Some TA uploads don't even specify the difficulty... `
    openExternalLink(null, htmlContent)
  }
}

async function openExternalLink(url, extraContent) {
  let htmlContent = ""
  if (url) htmlContent += "Do you really want to visit <b style='color:red'>" + url + "</b> ?<br><br>"
  if (extraContent) htmlContent += extraContent + "<br><br>"
  htmlContent += "<b style='color:red'>Only click OK "
  if (!url) htmlContent += ", or alternative hyperlinks, "
  htmlContent += "if you know the link is safe or accept the risks.</b><br>"
  let swalData = {
    title: "<a style='color:red'>Accessing external website(s)</a>",
    html: htmlContent,
    showConfirmButton: url,
    showCancelButton: true,
    returnFocus: false,
    width: "70%",
  }
  if (document.getElementById("btnDarkMode").style.backgroundColor == "lightblue") swalData["background"] = "lightgrey"
  let confirmation = await Swal.fire(swalData)
  if (confirmation.isConfirmed) window.open(url, "_blank")
}

function endSearch(){
  if (searchboxIsFocused == 1) {
    document.getElementById("searchResultsSpan").style.display = "none"
    document.getElementById("EndOfSearch").style.display = "none"
    document.activeElement.blur()
    searchboxIsFocused = 0
  }
}

var currentFocus = -1;
document.getElementById("searchbox").addEventListener("keydown", function(e) {
  document.getElementById("searchResultsSpan").style.display = "block"
  var x = document.getElementById("searchResultsSpan")
  if (x) x = x.getElementsByTagName("div")
  if (e.keyCode == 40) {
    currentFocus++;
    addActive(x);
  } 
  else if (e.keyCode == 38) {
    currentFocus--;
    addActive(x);
  } 
  else if (e.keyCode == 13) {
    e.preventDefault();
    if (currentFocus > -1) {
      if (x) x[currentFocus].click();
    }
  }
});
function addActive(x) {
    if (!x) return false;
    removeActive(x);
    if (currentFocus >= x.length) currentFocus = 0;
    if (currentFocus < 0) currentFocus = (x.length - 1);
    x[currentFocus].classList.add("selectedResult");
  }
function removeActive(x) {
  for (var i = 0; i < x.length; i++) {
    x[i].classList.remove("selectedResult");
  }
}

var searchboxIsFocused = 0
document.onkeydown = function(e){
  if (e.ctrlKey && e.keyCode == 'F'.charCodeAt(0)){
    e.preventDefault();
    document.getElementById("searchbox").focus()
    window.scrollTo(0,0)
  }
  else if (e.key == "Escape") {
    endSearch()
  }
  else if (searchboxIsFocused == 0) { 
    if (e.key == "ArrowLeft") {
      timeline.moveTo(timeline.getWindow().start)
    }
    else if (e.key == "ArrowRight") {
      timeline.moveTo(timeline.getWindow().end)
    }
  }
}

function changeDarkMode() {
  var element = document.body;
  element.classList.toggle("dark-mode");
  if (document.documentElement.style.getPropertyValue("--gridColor") == "#f5f5f5") {
    document.documentElement.style.setProperty("--gridColor","#282A2E")
    document.getElementById("btnDarkMode").style.backgroundColor = ""
    localStorage.setItem("roadmap-darkMode","1")
  }
  else {
    document.documentElement.style.setProperty("--gridColor","#f5f5f5")
    document.getElementById("btnDarkMode").style.backgroundColor = "lightblue"
    localStorage.setItem("roadmap-darkMode","0")
  }
}

run()