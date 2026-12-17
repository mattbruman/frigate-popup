# Frigate Popup Card

A Home Assistant Lovelace card that collects Frigate snapshots while **person
detection** is active on any of your configured cameras, then keeps the gallery
on screen for a hold period that **only starts once the last camera stops
detecting a person**. Built to live inside a [Bubble Card](https://github.com/Clooos/Bubble-Card)
popup, but works standalone too.

![Themes](https://img.shields.io/badge/themes-11-ff6ec7)

## How it works

1. While any configured camera is detecting a person, snapshots are collected
   into a grid (newest first).
2. When the grid is full (`rows x columns`), the oldest image is replaced by
   each new snapshot (FIFO). Tiles are sized dynamically: the grid uses only as
   many columns as there are snapshots, up to `columns`, and never shrinks
   tiles below a minimum width - extra snapshots wrap to more rows. The
   timestamp of each detection is shown below its image.
3. The hold countdown does **not** start while any camera is still detecting.
   The moment the last detection ends, the countdown starts (default 30
   seconds), after which the gallery clears.
4. A new detection while the countdown is pending cancels it and keeps
   collecting.

The grid is animated: new snapshots slide in, existing tiles glide aside to
make room (FLIP animation), and when Frigate updates an event's snapshot the
new image crossfades over the old one instead of flashing.

Events arrive over the Home Assistant websocket through the
[Frigate integration](https://github.com/blakeblackshear/frigate-hass-integration)
(v5.0+, no MQTT broker required in Home Assistant). Thumbnails are proxied
through Home Assistant's authenticated Frigate API, so no Frigate URL or
credentials are exposed to the browser. When an event ends, its thumbnail is
refetched so the tile shows Frigate's final "best" snapshot.

## Installation

### HACS (custom repository)

1. HACS > Integrations > three-dot menu > **Custom repositories**
2. Repository: `https://github.com/mattbruman/frigate-popup`, Category:
   **Lovelace**
3. Install **Frigate Popup Card**, then hard-refresh your browser.

### Manual

Download [`frigate-popup.js`](frigate-popup.js) into
`config/www/`, then add the resource:

```yaml
lovelace:
  resources:
    - url: /local/frigate-popup.js
      type: module
```

## Usage with Bubble Card popup

```yaml
type: custom:bubble-card
card_type: popup
name: Person detections
cards:
  - type: custom:frigate-popup-card
    cameras:
      - front_door
      - back_yard
    columns: 3
    rows: 2
    hold_seconds: 30
    theme: matrix
```

## Configuration

All options are editable from the card's visual editor.

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `cameras` | list | - | Frigate camera names (e.g. `front_door`). The editor shows a checkbox list of the cameras it detects from your Frigate `person_occupancy` sensors; undetected cameras can be typed into the additional-cameras field. |
| `labels` | list | `person` | Frigate labels to track. |
| `frigate_instance_id` | string | `frigate` | The Frigate MQTT `client_id` of your Frigate instance (defaults to `frigate`). Only needs changing for multiple Frigate instances or a custom `client_id`. |
| `columns` | number | `3` | Maximum grid columns. The grid only uses as many columns as there are snapshots, and never shrinks tiles below `min_tile_width` - extra snapshots wrap to additional rows instead. |
| `rows` | number | `2` | Maximum grid rows. Together with columns this sets the snapshot capacity (`rows x columns`). |
| `min_tile_width` | number | `240` | Smallest allowed tile width in pixels. Raise it for larger tiles (e.g. `400` for one tile per row on a phone-width popup). |
| `hold_seconds` | number | `30` | Seconds the gallery stays after the last detection ends. `0` holds until you press **Clear**. |
| `theme` | string | `default` | One of the built-in themes (below). |
| `title` | string | `Frigate Detections` | Header title. |
| `show_camera_names` | bool | `true` | Overlay the camera name on each tile. |
| `show_timestamps` | bool | `true` | Overlay the detection time on each tile. |
| `show_status` | bool | `true` | Show a chip per camera that lights up while that camera is detecting. |
| `debug` | bool | `false` | Show a debug line with the number of Frigate events received and the last event's type/camera/label (also logs full events to the browser console). |

## Themes

All theming is done with CSS variables, so any theme can also be overridden
from a Home Assistant theme or `card-mod` by targeting `frigate-popup-card`.

| Theme | Look |
| --- | --- |
| `default` | Follows your Home Assistant theme |
| `cyberpunk` | Neon cyan/magenta on black, glow |
| `lcars` | Starship console: orange LCARS header and pill shapes |
| `pipboy` | Wasteland terminal: green phosphor with scanlines |
| `pipboy_amber` | Wasteland terminal: amber phosphor with scanlines |
| `matrix` | Digital rain: green phosphor on black with rain streaks |
| `tron` | The grid: cyan glow on deep blue with grid lines |
| `nostromo` | MU/TH/UR terminal: pale green CRT with scanlines |
| `synthwave` | Neon sunset: pink/orange glow over purple |
| `hal9000` | Calm and red: dark panel with a red eye |
| `back_to_the_future` | Flux capacitor frame: three glowing arms pulsing in sequence behind the grid |

## Notes

- Card size adapts to its container, so it renders cleanly inside a Bubble
  Card popup of any width.
- If the card reports a subscription error, check that the Frigate integration
  is loaded (v5.0+) and that `frigate_instance_id` matches your Frigate
  `mqtt.client_id`.

## License

[MIT](LICENSE)
