param(
    [Parameter(Mandatory = $true)][string]$Source,
    [Parameter(Mandatory = $true)][string]$OutDir,
    [int]$Inset = 0
)
# Prepares the app icon from artwork that has a white margin around it.
#
# iOS rounds app icons itself, so artwork that already has a white border and
# rounded corners would show as a tile inside a white frame. This script crops
# the white margin (plus -Inset pixels, so iOS's rounded corners hide the
# artwork's own corners), and writes into -OutDir:
#   icon-cropped.png   1024x1024, no transparency  -> copy to assets\images\icon.png
#   splash.png         512x512, rounded corners    -> copy to assets\images\splash-icon.png
#   preview-*.png      how iOS shows the original and the cropped icon, to compare
#
# Example (the current icon was made like this):
#   powershell -ExecutionPolicy Bypass -File scripts\prepare-icon.ps1 `
#     -Source assets\source\icon-original.png -OutDir $env:TEMP\icon -Inset 28

Add-Type -AssemblyName System.Drawing
Add-Type -ReferencedAssemblies System.Drawing -TypeDefinition @"
using System;
using System.Drawing;
using System.Drawing.Imaging;
using System.Runtime.InteropServices;
public static class IconTools {
    // Bounding box of all pixels that are not (almost) white.
    public static Rectangle ContentBounds(Bitmap bmp, int whiteThreshold) {
        var data = bmp.LockBits(new Rectangle(0, 0, bmp.Width, bmp.Height), ImageLockMode.ReadOnly, PixelFormat.Format32bppArgb);
        int stride = data.Stride; byte[] px = new byte[stride * bmp.Height];
        Marshal.Copy(data.Scan0, px, 0, px.Length); bmp.UnlockBits(data);
        int minX = bmp.Width, minY = bmp.Height, maxX = -1, maxY = -1;
        for (int y = 0; y < bmp.Height; y++) for (int x = 0; x < bmp.Width; x++) {
            int i = y * stride + x * 4; byte b = px[i], g = px[i + 1], r = px[i + 2];
            if (r < whiteThreshold || g < whiteThreshold || b < whiteThreshold) {
                if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y;
            }
        }
        return Rectangle.FromLTRB(minX, minY, maxX + 1, maxY + 1);
    }
}
"@

function New-RoundedPath([float]$x, [float]$y, [float]$w, [float]$h, [float]$r) {
    $p = New-Object System.Drawing.Drawing2D.GraphicsPath; $d = $r * 2
    $p.AddArc($x, $y, $d, $d, 180, 90); $p.AddArc($x + $w - $d, $y, $d, $d, 270, 90)
    $p.AddArc($x + $w - $d, $y + $h - $d, $d, $d, 0, 90); $p.AddArc($x, $y + $h - $d, $d, $d, 90, 90)
    $p.CloseFigure(); return $p
}

function Save-Preview([System.Drawing.Image]$img, [string]$path) {
    # iOS draws icons with ~22.4% corner radius; show it on a dark "home screen".
    $size = 300; $pad = 30
    $bmp = New-Object System.Drawing.Bitmap ($size + 2 * $pad), ($size + 2 * $pad)
    $g = [System.Drawing.Graphics]::FromImage($bmp); $g.SmoothingMode = 'AntiAlias'; $g.InterpolationMode = 'HighQualityBicubic'
    $g.Clear([System.Drawing.Color]::FromArgb(255, 28, 28, 30))
    $scaled = New-Object System.Drawing.Bitmap $size, $size
    $sg = [System.Drawing.Graphics]::FromImage($scaled); $sg.InterpolationMode = 'HighQualityBicubic'
    $sg.DrawImage($img, 0, 0, $size, $size); $sg.Dispose()
    $brush = New-Object System.Drawing.TextureBrush $scaled
    $brush.TranslateTransform($pad, $pad)
    $g.FillPath($brush, (New-RoundedPath $pad $pad $size $size ($size * 0.2237)))
    $g.Dispose(); $bmp.Save($path, [System.Drawing.Imaging.ImageFormat]::Png); $bmp.Dispose(); $scaled.Dispose()
}

$original = New-Object System.Drawing.Bitmap $Source
$bounds = [IconTools]::ContentBounds($original, 245)
Write-Output "Content bounds: x=$($bounds.X) y=$($bounds.Y) w=$($bounds.Width) h=$($bounds.Height)"

# Square crop around the content (use the larger side, centered).
$side = [Math]::Min($bounds.Width, $bounds.Height) - 2 * $Inset
$cx = $bounds.X + $bounds.Width / 2; $cy = $bounds.Y + $bounds.Height / 2
$crop = New-Object System.Drawing.RectangleF ($cx - $side / 2), ($cy - $side / 2), $side, $side

$icon = New-Object System.Drawing.Bitmap 1024, 1024, ([System.Drawing.Imaging.PixelFormat]::Format24bppRgb)
$g = [System.Drawing.Graphics]::FromImage($icon)
$g.InterpolationMode = 'HighQualityBicubic'; $g.PixelOffsetMode = 'HighQuality'
$g.Clear([System.Drawing.Color]::White)
$g.DrawImage($original, (New-Object System.Drawing.RectangleF 0, 0, 1024, 1024), $crop, [System.Drawing.GraphicsUnit]::Pixel)
$g.Dispose()
$icon.Save((Join-Path $OutDir 'icon-cropped.png'), [System.Drawing.Imaging.ImageFormat]::Png)

# Splash: rounded square with transparent corners.
$splash = New-Object System.Drawing.Bitmap 512, 512, ([System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
$g = [System.Drawing.Graphics]::FromImage($splash); $g.SmoothingMode = 'AntiAlias'; $g.InterpolationMode = 'HighQualityBicubic'
$g.Clear([System.Drawing.Color]::Transparent)
$small = New-Object System.Drawing.Bitmap 512, 512
$sg = [System.Drawing.Graphics]::FromImage($small); $sg.InterpolationMode = 'HighQualityBicubic'; $sg.DrawImage($icon, 0, 0, 512, 512); $sg.Dispose()
$g.FillPath((New-Object System.Drawing.TextureBrush $small), (New-RoundedPath 0 0 512 512 (512 * 0.2237)))
$g.Dispose(); $splash.Save((Join-Path $OutDir 'splash.png'), [System.Drawing.Imaging.ImageFormat]::Png)

Save-Preview $original (Join-Path $OutDir 'preview-original.png')
Save-Preview $icon (Join-Path $OutDir 'preview-cropped.png')
$icon.Dispose(); $splash.Dispose(); $small.Dispose(); $original.Dispose()
Write-Output 'done'
