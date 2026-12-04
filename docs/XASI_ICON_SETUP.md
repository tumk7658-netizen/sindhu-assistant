# XASI approved launcher icon

The approved XASI artwork is not yet committed as a binary asset. When it is supplied, save the square PNG as:

`assets/images/xasi-approved-icon.png`

Generate all Expo and native Android launcher resources with:

```bash
python -m pip install Pillow
python scripts/generate-xasi-icons.py
```

The generator writes the Expo icon, adaptive foreground/background, splash artwork, and Android mipmap density assets. Do not change the Android application ID or deep-link scheme as part of this visual branding step.
