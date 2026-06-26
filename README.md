# MarkMap

**Visualize Your Thoughts at the Speed of Mind**

MarkMap is a fast, beautiful, and intuitive node-based editor for creating mind maps, flowcharts, and architecture diagrams right in your browser. With a modern, highly aesthetic interface built on pure vanilla JavaScript and CSS, MarkMap provides infinite canvas exploration with zero bloat.

## Features

- **Infinite Canvas**: Pan, zoom, and explore without boundaries.
- **Smart Alignment & Rulers**: Snapping alignment guides with pixel-perfect distance rulers help you keep your diagram perfectly structured.
- **Custom Shapes & Colors**: Switch nodes between Rectangles, Pills, Circles, Diamonds, and Parallelograms, and style them with custom colors.
- **Dark Mode First**: A beautiful, glassmorphic dark interface that is easy on the eyes.
- **Mermaid Markdown Export/Import**: Export your entire graph to a standard `.md` file containing Mermaid syntax. Your shapes and colors are fully preserved and can be imported back at any time.
- **Multiple Tabs**: Work on multiple diagrams simultaneously within the same session.

## Getting Started

This project is built using Vite to ensure a fast, lean development experience.

### Prerequisites
- Node.js (v16 or higher)
- npm or pnpm

### Installation

1. Clone the repository:
   ```bash
   git clone https://github.com/LoAy-Ashraf-744/MarkMap.git
   cd MarkMap
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Start the development server:
   ```bash
   npm run dev
   ```

4. Open your browser and navigate to `http://localhost:5173` to see the Landing Page, and click "Open Editor" to start mapping!

## Usage

- **Add Node**: Click the `+` icon on any existing node, or drag a line from the node handles.
- **Edit Node**: Double-click any node to instantly edit its text, or press `F2`.
- **Delete Node**: Press `Delete`/`Backspace` or use the hover action menu.
- **Pan Canvas**: Hold `Space` and drag, or middle-click and drag.
- **Zoom**: Scroll the mouse wheel.
- **Box Selection**: Click and drag on the empty canvas to select multiple nodes.

## Deployment

MarkMap is configured for seamless deployment to Vercel. 
To deploy, simply link this repository to a Vercel project, and it will automatically build using Vite. The `vercel.json` configuration ensures clean URLs for routing between the landing page and the editor.

## License

This project is open-source and available under the MIT License.
