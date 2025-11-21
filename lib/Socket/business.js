"use strict"
Object.defineProperty(exports, "__esModule", { value: true })
const business_1 = require("../Utils/business")
const WABinary_1 = require("../WABinary")
const generic_utils_1 = require("../WABinary/generic-utils")
const messages_recv_1 = require("./messages-recv")
const makeBusinessSocket = (config) => {
const sock = messages_recv_1.makeMessagesRecvSocket(config)
const { authState, query, waUploadToServer } = sock
const getCatalog = async ({ jid, limit, cursor }) => {
jid = jid || authState.creds.me?.id
jid = WABinary_1.jidNormalizedUser(jid)
const queryParamNodes = [
{
tag: 'limit',
attrs: {},
content: Buffer.from((limit || 10).toString())
},
{
tag: 'width',
attrs: {},
content: Buffer.from('100')
},
{
tag: 'height',
attrs: {},
content: Buffer.from('100')
},
]
if (cursor) {
queryParamNodes.push({
tag: 'after',
attrs: {},
content: cursor
})
}
const result = await query({
tag: 'iq',
attrs: {
to: WABinary_1.S_WHATSAPP_NET,
type: 'get',
xmlns: 'w:biz:catalog'
},
content: [
{
tag: 'product_catalog',
attrs: {
jid,
'allow_shop_source': 'true'
},
content: queryParamNodes
}
]
})
return business_1.parseCatalogNode(result)
}
const getCollections = async (jid, limit = 51) => {
jid = jid || authState.creds.me?.id
jid = WABinary_1.jidNormalizedUser(jid)
const result = await query({
tag: 'iq',
attrs: {
to: WABinary_1.S_WHATSAPP_NET,
type: 'get',
xmlns: 'w:biz:catalog',
'smax_id': '35'
},
content: [
{
tag: 'collections',
attrs: {
'biz_jid': jid,
},
content: [
{
tag: 'collection_limit',
attrs: {},
content: Buffer.from(limit.toString())
},
{
tag: 'item_limit',
attrs: {},
content: Buffer.from(limit.toString())
},
{
tag: 'width',
attrs: {},
content: Buffer.from('100')
},
{
tag: 'height',
attrs: {},
content: Buffer.from('100')
}
]
}
]
})
return business_1.parseCollectionsNode(result)
}
const getOrderDetails = async (orderId, tokenBase64) => {
const result = await query({
tag: 'iq',
attrs: {
to: WABinary_1.S_WHATSAPP_NET,
type: 'get',
xmlns: 'fb:thrift_iq',
'smax_id': '5'
},
content: [
{
tag: 'order',
attrs: {
op: 'get',
id: orderId
},
content: [
{
tag: 'image_dimensions',
attrs: {},
content: [
{
tag: 'width',
attrs: {},
content: Buffer.from('100')
},
{
tag: 'height',
attrs: {},
content: Buffer.from('100')
}
]
},
{
tag: 'token',
attrs: {},
content: Buffer.from(tokenBase64)
}
]
}
]
})
return business_1.parseOrderDetailsNode(result)
}
const productUpdate = async (productId, update) => {
update = await business_1.uploadingNecessaryImagesOfProduct(update, waUploadToServer)
const editNode = business_1.toProductNode(productId, update)
// Increase timeout for product update when multiple images are present
const imageCount = update.images?.length || 0
const queryTimeout = imageCount > 5 ? 300000 : 120000 // 5 minutes for many images, 2 minutes otherwise
const result = await query({
tag: 'iq',
attrs: {
to: WABinary_1.S_WHATSAPP_NET,
type: 'set',
xmlns: 'w:biz:catalog'
},
content: [
{
tag: 'product_catalog_edit',
attrs: { v: '1' },
content: [
editNode,
{
tag: 'width',
attrs: {},
content: '100'
},
      {
        tag: 'height',
        attrs: {},
        content: '100'
      }
    ]
  }
]
}, queryTimeout)
const productCatalogEditNode = generic_utils_1.getBinaryNodeChild(result, 'product_catalog_edit')
const productNode = generic_utils_1.getBinaryNodeChild(productCatalogEditNode, 'product')
return business_1.parseProductNode(productNode)
}
const productCreate = async (create) => {
// ensure isHidden is defined
create.isHidden = !!create.isHidden
create = await business_1.uploadingNecessaryImagesOfProduct(create, waUploadToServer)
// Log processed images for debugging
if (create.images && create.images.length > 0) {
const imageInfo = create.images.map((img, idx) => ({
index: idx,
hasUrl: 'url' in img,
url: 'url' in img ? img.url.toString().substring(0, 100) : 'N/A',
isWhatsAppUrl: 'url' in img ? img.url.toString().includes('.whatsapp.net') : false
}))
console.log(`[BaileysPro] Product images after upload: ${JSON.stringify(imageInfo)}`)
}
const createNode = business_1.toProductNode(undefined, create)
// Log the XML node being sent for debugging
console.log(`[BaileysPro] Product node structure:`, JSON.stringify({
tag: createNode.tag,
attrs: createNode.attrs,
contentLength: createNode.content?.length || 0,
hasName: createNode.content?.some(c => c.tag === 'name'),
hasDescription: createNode.content?.some(c => c.tag === 'description'),
hasPrice: createNode.content?.some(c => c.tag === 'price'),
hasCurrency: createNode.content?.some(c => c.tag === 'currency'),
hasUrl: createNode.content?.some(c => c.tag === 'url'),
hasRetailerId: createNode.content?.some(c => c.tag === 'retailer_id'),
hasMedia: createNode.content?.some(c => c.tag === 'media'),
mediaImagesCount: createNode.content?.find(c => c.tag === 'media')?.content?.length || 0,
hasComplianceInfo: createNode.content?.some(c => c.tag === 'compliance_info')
}, null, 2))
// Increase timeout for product creation when multiple images are present
// Each image upload can take time, so we need a longer timeout for the entire operation
const imageCount = create.images?.length || 0
const queryTimeout = imageCount > 5 ? 300000 : 120000 // 5 minutes for many images, 2 minutes otherwise
const result = await query({
tag: 'iq',
attrs: {
to: WABinary_1.S_WHATSAPP_NET,
type: 'set',
xmlns: 'w:biz:catalog'
},
content: [
{
tag: 'product_catalog_add',
attrs: { v: '1' },
content: [
createNode,
{
tag: 'width',
attrs: {},
content: '100'
},
{
tag: 'height',
attrs: {},
content: '100'
}
]
}
]
}, queryTimeout)
const productCatalogAddNode = generic_utils_1.getBinaryNodeChild(result, 'product_catalog_add')
const productNode = generic_utils_1.getBinaryNodeChild(productCatalogAddNode, 'product')
return business_1.parseProductNode(productNode)
}
const productDelete = async (productIds) => {
const result = await query({
tag: 'iq',
attrs: {
to: WABinary_1.S_WHATSAPP_NET,
type: 'set',
xmlns: 'w:biz:catalog'
},
content: [
{
tag: 'product_catalog_delete',
attrs: { v: '1' },
content: productIds.map(id => ({
tag: 'product',
attrs: {},
content: [
{
tag: 'id',
attrs: {},
content: Buffer.from(id)
}
]
}))
}
]
})
const productCatalogDelNode = generic_utils_1.getBinaryNodeChild(result, 'product_catalog_delete')
return {
deleted: +(productCatalogDelNode?.attrs?.deleted_count || 0) 
}
}
return {
...sock,
logger: config.logger,
getOrderDetails,
getCatalog,
getCollections,
productCreate,
productDelete,
productUpdate
}
}
module.exports = {
makeBusinessSocket
}