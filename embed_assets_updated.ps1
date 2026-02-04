$html = Get-Content 'd:/QuestMaze -OTO1/oto1-sales.html' -Raw
$mockup = [Convert]::ToBase64String([IO.File]::ReadAllBytes('C:/Users/patel/.gemini/antigravity/brain/0644a309-05fe-4161-a32b-fc7d38e7610b/questmaze_mockup_1770204602818.png'))
$grid = [Convert]::ToBase64String([IO.File]::ReadAllBytes('C:/Users/patel/.gemini/antigravity/brain/0644a309-05fe-4161-a32b-fc7d38e7610b/maze_styles_grid_1770204618241.png'))
# $ui = [Convert]::ToBase64String([IO.File]::ReadAllBytes('C:/Users/patel/.gemini/antigravity/brain/0644a309-05fe-4161-a32b-fc7d38e7610b/uploaded_media_1770204562573.png'))

# New Images from GitHub
$maze_style_oto2 = [Convert]::ToBase64String([IO.File]::ReadAllBytes('d:/QuestMaze -OTO1/Maze style oto2.png'))
$oto2_maze = [Convert]::ToBase64String([IO.File]::ReadAllBytes('d:/QuestMaze -OTO1/oto2 maze.png'))

$html = $html.Replace('src="questmaze_mockup.png"', "src=""data:image/png;base64,$mockup""")
$html = $html.Replace('src="maze_styles_grid.png"', "src=""data:image/png;base64,$grid""")
# Replace ui_screenshot with the full dashboard from github
$html = $html.Replace('src="ui_screenshot.png"', "src=""data:image/png;base64,$oto2_maze""")
# Add the maze style styles selector as well
$html = $html.Replace('alt="Maze Styles Grid" class="visual-image">', "alt=""Maze Styles Grid"" class=""visual-image""><img src=""data:image/png;base64,$maze_style_oto2"" alt=""Styles Menu"" style=""margin-top:1rem; border-radius:10px; width:100% border:1px solid rgba(255,255,255,0.1);"">")

Set-Content -Path 'd:/QuestMaze -OTO1/oto1-sales-standalone.html' -Value $html -Encoding utf8
Write-Host "Done: File updated at d:/QuestMaze -OTO1/oto1-sales-standalone.html"
