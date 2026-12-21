// Optional macOS utility for regenerating the LinkedIn preview card.
import AppKit
let w = 1200, h = 630
let bitmap = NSBitmapImageRep(bitmapDataPlanes:nil, pixelsWide:w, pixelsHigh:h, bitsPerSample:8, samplesPerPixel:4, hasAlpha:true, isPlanar:false, colorSpaceName:.deviceRGB, bytesPerRow:0,bitsPerPixel:0)!
NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep:bitmap)
func color(_ rgb:Int) -> NSColor {
    return NSColor(srgbRed: CGFloat((rgb>>16)&255)/255,green:CGFloat((rgb>>8)&255)/255,blue:CGFloat(rgb&255)/255,alpha:1)
}
func box(_ x:CGFloat,_ y:CGFloat,_ a:CGFloat,_ b:CGFloat,_ r:CGFloat,_ c:Int){
    color(c).setFill()
    NSBezierPath(roundedRect:NSRect(x:x,y:630-y-b,width:a,height:b),xRadius:r,yRadius:r).fill()
}
func text(_ str:String,_ x:CGFloat,_ y:CGFloat,_ size:CGFloat,_ c:Int,_ weight:NSFont.Weight = .semibold){
    let attr: [NSAttributedString.Key:Any] = [.font:NSFont.systemFont(ofSize:size,weight:weight),.foregroundColor:color(c)]
    let line = NSAttributedString(string:str, attributes:attr)
    line.draw(at:NSPoint(x:x,y:630-y-line.size().height))
}
let bg = 0x102740, teal = 0x72e4ce, white = 0xffffff, light = 0xc3d8e5
box(0,0,1200,630,0,bg)
for i in 0..<2 {
    let x=CGFloat(66+i*19)
    let shape=NSBezierPath()
    shape.move(to:NSPoint(x:x,y:545))
    shape.line(to:NSPoint(x:x+16,y:576))
    shape.line(to:NSPoint(x:x+26,y:576))
    shape.line(to:NSPoint(x:x+10,y:545))
    shape.close()
    color(teal).setFill()
    shape.fill()
}
text("RevenueOS",125,45,38,white,.bold)
text("INTERACTIVE DEMO",865,57,21,teal)
box(67,118,1066,1,0,0x365067)
text("Would you pitch",65,169,67,white,.bold)
text("a $250K upgrade",65,249,67,teal,.bold)
text("during an outage?",65,329,67,white,.bold)
text("Explore the account. Review the AI’s advice.",68,487,29,light,.medium)
box(740,176,390,273,24,white)
text("ACCOUNT 360",770,205,18,0x006f69)
text("City of Springfield",769,236,34,bg,.bold)
box(770,298,328,1,0,0xdce4ec)
text("Open escalations",770,323,21,0x46566d,.medium)
text("2",1076,320,25,bg)
box(770,371,328,50,10,0xffefdf)
text("Hold the expansion pitch",788,382,21,0x914413)
try bitmap.representation(using:.png,properties:[:])!.write(to:URL(fileURLWithPath:"demo/preview.png"))
