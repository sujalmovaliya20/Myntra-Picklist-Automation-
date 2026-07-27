Add-Type -AssemblyName System.Drawing

$src = "C:\Users\Brijesh Movaliya\.gemini\antigravity-ide\brain\4aa4f5a0-4135-4773-a07e-5499b2f9c5f5\myntra_brand_icon_1784911298926.png"
$destDir = Join-Path $PSScriptRoot "public\icons"

if (-not (Test-Path $destDir)) {
    New-Item -ItemType Directory -Force -Path $destDir | Out-Null
}

$sizes = @(16, 48, 128)

foreach ($size in $sizes) {
    $bmp = New-Object System.Drawing.Bitmap($size, $size)
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    
    $srcImg = [System.Drawing.Image]::FromFile($src)
    $g.DrawImage($srcImg, 0, 0, $size, $size)
    
    $destPath = Join-Path $destDir "icon$size.png"
    
    # Save as PNG
    $bmp.Save($destPath, [System.Drawing.Imaging.ImageFormat]::Png)
    
    $srcImg.Dispose()
    $g.Dispose()
    $bmp.Dispose()
    
    Write-Host "Resized and saved: icon$size.png ($size x $size)"
}

Write-Host "Icons generation completed successfully!"
