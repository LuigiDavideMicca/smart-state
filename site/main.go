package main

import "github.com/LuigiDavideMicca/borgo/v2"

// the site has no api of its own: the go half serves the pages, the files
// and the cards, and caches what the pages say they can share
func main() {
	borgo.Serve()
}
