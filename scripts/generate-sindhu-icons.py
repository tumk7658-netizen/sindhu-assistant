from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "assets" / "images"
SIZE = 1024
PAPER = (245, 243, 236, 255)
INK = (22, 50, 56, 255)
TEAL = (12, 119, 114, 255)


def cubic(p0, p1, p2, p3, steps=160):
    points = []
    for index in range(steps + 1):
        t = index / steps
        u = 1 - t
        point = tuple(
            (u**3 * p0[axis])
            + (3 * u**2 * t * p1[axis])
            + (3 * u * t**2 * p2[axis])
            + (t**3 * p3[axis])
            for axis in range(2)
        )
        points.append(point)
    return points


def line(draw, points, color, width):
    draw.line(points, fill=color, width=width, joint="curve")
    radius = width // 2
    for x, y in (points[0], points[-1]):
        draw.ellipse((x - radius, y - radius, x + radius, y + radius), fill=color)


def draw_mark(image, scale=1.0, color=TEAL, accent=INK, center=(512, 512)):
    draw = ImageDraw.Draw(image)
    base_path = (
        cubic((210, 300), (365, 128), (665, 172), (758, 354))
        + cubic((758, 354), (829, 493), (734, 617), (592, 620))[1:]
        + cubic((592, 620), (450, 624), (320, 509), (273, 637))[1:]
        + cubic((273, 637), (227, 761), (385, 847), (597, 786))[1:]
    )
    def transform(point):
        return (center[0] + (point[0] - 500) * scale, center[1] + (point[1] - 500) * scale)

    main = [transform(point) for point in base_path]
    main_width = max(2, int(72 * scale))
    line(draw, main, color, main_width)
    first = [transform(point) for point in cubic((222, 480), (266, 438), (322, 420), (374, 434), 50)]
    second = [transform(point) for point in cubic((553, 808), (632, 811), (701, 779), (757, 724), 60)]
    accent_width = max(2, int(43 * scale))
    line(draw, first, accent, accent_width)
    line(draw, second, accent, accent_width)
    dot_x, dot_y = transform((744, 251))
    dot_r = max(2, int(34 * scale))
    draw.ellipse((dot_x - dot_r, dot_y - dot_r, dot_x + dot_r, dot_y + dot_r), fill=accent)
    return image


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    icon = Image.new("RGBA", (SIZE, SIZE), PAPER)
    draw_mark(icon, 0.70, center=(SIZE / 2, SIZE / 2))
    icon.save(OUT / "icon.png")

    foreground = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
    draw_mark(foreground, 0.56, center=(SIZE / 2, SIZE / 2))
    foreground.save(OUT / "android-icon-foreground.png")

    background = Image.new("RGBA", (SIZE, SIZE), PAPER)
    background.save(OUT / "android-icon-background.png")

    monochrome = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
    draw_mark(monochrome, 0.56, color=(255, 255, 255, 255), accent=(255, 255, 255, 255))
    monochrome.save(OUT / "android-icon-monochrome.png")

    splash = Image.new("RGBA", (512, 512), PAPER)
    draw_mark(splash, 0.52, center=(256, 256))
    splash.save(OUT / "splash-icon.png")

    favicon = Image.new("RGBA", (128, 128), PAPER)
    draw_mark(favicon, 0.072, center=(64, 64))
    favicon.save(OUT / "favicon.png")


if __name__ == "__main__":
    main()
